"""Koppeling met het lobbysysteem van Lemon: de kiosk aan de experience.

Bezoekers scannen hun bandje aan de kiosk. Zodra de experience start, stelt
de kiosk de spelers van die sessie ter beschikking, op twee manieren:

- de kiosk stuurt ze zelf door (POST naar /api/lemon/session), de standaard;
- of deze server vraagt ze op bij de kiosk (GET http://<kiosk>:<poort>/players),
  als fallback; aan of uit te zetten in config.yaml.

Na het oordeel van de host (groen of rood) krijgt de kiosk een stopbericht
(POST http://<kiosk>:<poort>/scores) met de sessionId en die
ene speler met score 0, nooit het resultaat (zie scores_payload).

Gegevensafspraak met IT van Sparkx: enkel de UUID van een speler mag
bewaard worden (als "bandje-ID" in de database en de logs). Naam en avatar
worden enkel in het geheugen gehouden, zolang de sessie loopt, om op het
hostscherm te tonen, en nergens weggeschreven: niet in de database, niet in
de logs, niet in logbestanden of foutmeldingen. Geboortedatum en de andere
velden worden bij het inlezen meteen weggelaten.
"""
from __future__ import annotations

import dataclasses
import ipaddress
import json
import re
import threading
import time
import uuid
from collections import deque
from dataclasses import dataclass
from pathlib import Path
from datetime import datetime

import httpx
from pydantic import BaseModel, ConfigDict, ValidationError

from app.config import Settings
from app.services.common import now_utc
from app.services.errors import DomainServiceError
from app.services.network_service import is_local_client

# Na zoveel tijd zonder nieuwe sessie verdwijnen naam en avatar ook uit het geheugen.
SESSION_TTL_SECONDS = 15 * 60
_NAME_MAX_LENGTH = 40
_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


class InvalidLemonDataError(DomainServiceError):
    """De kiosk stuurde iets dat geen geldige sessie is."""


@dataclass(frozen=True)
class LemonPlayer:
    id: str  # UUID van de speler, het enige dat bewaard mag worden
    first_name: str
    last_initial: str
    avatar_url: str | None
    avatar_color: str | None


@dataclass(frozen=True)
class LemonSession:
    key: str
    players: tuple[LemonPlayer, ...]
    received_at: datetime
    via: str
    received_monotonic: float


class _PlayerIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: uuid.UUID
    firstName: str = ""
    lastName: str = ""
    avatarUrl: str | None = None
    avatarColor: str | None = None


class _SessionIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    sessionId: str
    players: list[_PlayerIn] = []


def _describe_invalid(exc: ValidationError) -> str:
    """Welk veld niet klopt (bv. "players.0.id: uuid_parsing"), om te zien of
    de kiosk een ander formaat stuurt. Enkel veldnamen en het soort fout,
    nooit de ontvangen waarden."""
    parts = [
        f"{'.'.join(str(p) for p in error['loc']) or 'geheel'}: {error['type']}"
        for error in exc.errors(include_input=False, include_url=False)[:3]
    ]
    return ", ".join(parts)


def parse_session(payload: object) -> tuple[str, tuple[LemonPlayer, ...]]:
    """Leest een sessie van de kiosk in en houdt enkel over wat nodig is.
    De foutmelding herhaalt nooit de ontvangen gegevens."""
    try:
        session = _SessionIn.model_validate(payload)
    except ValidationError as exc:
        error = InvalidLemonDataError("Ongeldige sessie van de kiosk.")
        error.hint = _describe_invalid(exc)
        raise error from None

    players = tuple(
        LemonPlayer(
            id=str(player.id),
            first_name=player.firstName.strip()[:_NAME_MAX_LENGTH],
            last_initial=player.lastName.strip()[:1].upper(),
            # Enkel een gewone https-link mag als afbeelding getoond worden.
            avatar_url=player.avatarUrl if (player.avatarUrl or "").startswith("https://") else None,
            avatar_color=player.avatarColor if _COLOR.match(player.avatarColor or "") else None,
        )
        for player in session.players
    )
    return session.sessionId, players


class LemonInbox:
    """De laatst ontvangen sessie, enkel in het geheugen. Een sessie die
    zowel via POST als via GET binnenkomt, telt maar één keer."""

    def __init__(self, *, ttl_seconds: float = SESSION_TTL_SECONDS, clock=time.monotonic) -> None:
        self._ttl_seconds = ttl_seconds
        self._clock = clock
        self._session: LemonSession | None = None
        # Speler-UUID -> (sessionId, ontvangen), om na het oordeel het
        # stopbericht naar de juiste sessie te sturen, ook als er intussen
        # al een nieuwe sessie binnenkwam. Enkel in het geheugen.
        self._player_sessions: dict[str, tuple[str, float]] = {}
        self._lock = threading.Lock()
        self.poll_error: str | None = None
        self.scores_error: str | None = None
        # Het laatste contact met de kiosk (ook geweigerd of ongeldig), voor
        # Beheer -> Systeem. Zonder namen of andere ontvangen gegevens.
        self._attempts: deque[dict] = deque(maxlen=10)
        # Wanneer de kiosk laatst goed antwoordde (ook "nu niemand"), voor het
        # startscherm van de pc.
        self.last_contact_at: datetime | None = None

    def record_attempt(self, *, via: str, sender: str | None, result: str, ok: bool) -> None:
        with self._lock:
            now = now_utc()
            self._attempts.appendleft({"at": now, "via": via, "sender": sender, "result": result, "ok": ok})
            if ok:
                self.last_contact_at = now

    def mark_contact(self) -> None:
        """De kiosk antwoordde goed op het ophalen (GET), ook zonder spelers."""
        with self._lock:
            self.last_contact_at = now_utc()

    def attempts(self) -> list[dict]:
        with self._lock:
            return list(self._attempts)

    def receive(self, payload: object, *, via: str) -> LemonSession | None:
        """Geeft de sessie terug als ze nieuw is, None als ze al gekend was
        of geen spelers heeft."""
        key, players = parse_session(payload)
        if not players:
            return None
        with self._lock:
            current = self._current_locked()
            if current is not None and current.key == key:
                return None
            self._session = LemonSession(
                key=key, players=players, received_at=now_utc(), via=via, received_monotonic=self._clock()
            )
            if via != "test":  # een testspeler bestaat niet bij de kiosk
                for player in players:
                    self._player_sessions[player.id] = (key, self._session.received_monotonic)
            return self._session

    def current(self) -> LemonSession | None:
        with self._lock:
            return self._current_locked()

    def is_kiosk_player(self, player_id: str) -> bool:
        """Mag deze speler op het hostscherm geopend worden? Enkel spelers die
        van de kiosk kwamen (en nog geen oordeel kregen), of de testspeler van
        Beheer -> Systeem. Een bandje zelf scannen (NFC of een lezer) kan
        niet meer: spelers komen enkel nog binnen via de kiosk."""
        with self._lock:
            current = self._current_locked()
            if player_id in self._player_sessions:
                return True
            return (
                current is not None
                and current.via == "test"
                and any(player.id == player_id for player in current.players)
            )

    def take_session_id(self, player_id: str) -> str | None:
        """De sessionId waarin deze speler van de kiosk kwam, of None als hij
        niet (meer) van de kiosk komt. Eén keer op te vragen: daarna is de
        speler afgehandeld."""
        with self._lock:
            self._current_locked()
            entry = self._player_sessions.pop(player_id, None)
            return None if entry is None else entry[0]

    def _current_locked(self) -> LemonSession | None:
        if self._session is not None and self._clock() - self._session.received_monotonic > self._ttl_seconds:
            self._session = None  # naam en avatar weg uit het geheugen
        now = self._clock()
        for player_id, (_, received) in list(self._player_sessions.items()):
            if now - received > self._ttl_seconds:
                del self._player_sessions[player_id]
        return self._session

    def age_seconds(self, session: LemonSession) -> float:
        return self._clock() - session.received_monotonic


_CONTENT_TYPE = re.compile(r"[^A-Za-z0-9/+.;= -]")


def _describe_response(response: httpx.Response) -> str:
    """Wat voor antwoord het was (soort en grootte), nooit de inhoud."""
    kind = _CONTENT_TYPE.sub("", response.headers.get("content-type", "")).strip()[:40] or "zonder soort"
    return f"geen JSON: {kind}, {len(response.content)} bytes"


def fetch_players(client: httpx.Client, *, host: str, port: int) -> object | None:
    """Vraagt de spelers op bij de kiosk (GET-fallback). Geeft None als de
    kiosk nu niemand heeft (leeg antwoord, bv. tussen twee games): dat is
    geen fout. Gooit InvalidLemonDataError met een algemene melding als het
    niet lukt; de inhoud van het antwoord komt nooit in een foutmelding."""
    try:
        response = client.get(f"http://{host}:{port}/players")
        response.raise_for_status()
    except httpx.HTTPError:
        raise InvalidLemonDataError("Kiosk niet bereikbaar.") from None
    if response.status_code == 204 or not response.content.strip():
        return None
    try:
        return response.json()
    except ValueError:
        error = InvalidLemonDataError("Onverwacht antwoord van de kiosk.")
        error.hint = _describe_response(response)
        raise error from None


def scores_payload(session_id: str, player_id: str) -> dict:
    """Stopbericht voor de kiosk na het oordeel (groen of rood): de sessie
    en één speler. De score is altijd 0: Lemon verwacht een score per speler
    (zelfde vorm als een gewoon scorebericht), maar de Ski Jump heeft er geen.
    Of iemand mag springen, gaat nooit naar Lemon. Lemon gebruikt dit enkel
    om het spel van die speler te stoppen."""
    return {"sessionId": session_id, "players": [{"id": player_id, "score": 0}]}


def send_scores(client: httpx.Client, *, host: str, port: int, payload: dict) -> None:
    """POST http://<kiosk>:<poort>/scores. Gooit InvalidLemonDataError met
    een algemene melding; de inhoud komt nooit in een foutmelding."""
    try:
        client.post(f"http://{host}:{port}/scores", json=payload).raise_for_status()
    except httpx.HTTPError:
        raise InvalidLemonDataError("Stopbericht naar de kiosk mislukt.") from None


# Een testspeler (Beheer -> Systeem -> Testspeler sturen) krijgt een UUID met
# een herkenbaar begin: zo staat hij als "Test" in Spelers en het logboek, en
# telt hij niet mee in het dagoverzicht. Echte UUID's van Lemon beginnen
# (praktisch) nooit zo.
TEST_PLAYER_PREFIX = "00000000-0000-4000-8000-"


def is_test_player(player_id: str | None) -> bool:
    return bool(player_id) and player_id.startswith(TEST_PLAYER_PREFIX)


def test_session_payload() -> dict:
    """Een verzonnen sessie met één testspeler, om het hostscherm te testen
    zonder kiosk (knop op Beheer -> Systeem)."""
    return {
        "sessionId": f"test-{uuid.uuid4()}",
        "players": [{
            "id": TEST_PLAYER_PREFIX + uuid.uuid4().hex[:12],
            "firstName": "Testspeler", "lastName": "", "avatarColor": "#facb0d",
        }],
    }


# --- Instellingen van de kiosk (Beheer -> Systeem) -------------------------
#
# Het IP-adres en de poort van de kiosk, en of de server de spelers zelf
# ophaalt, stelt de beheerder in op het beheerscherm. Dat wordt bewaard in
# data/ (naast de database): zo blijft het staan bij een update of een
# herinstallatie, en gaat het voor op wat in config.yaml staat.

KIOSK_SETTINGS_FILE = "lemon-kiosk.json"


class InvalidKioskSettingsError(DomainServiceError):
    """Ongeldig IP-adres of ongeldige poort voor de kiosk."""


def kiosk_settings_path(settings: Settings) -> Path:
    return Path(settings.database_path).resolve().parent / KIOSK_SETTINGS_FILE


def apply_saved_kiosk_settings(settings: Settings) -> Settings:
    try:
        data = json.loads(kiosk_settings_path(settings).read_text(encoding="utf-8"))
        return dataclasses.replace(
            settings,
            lemon_kiosk_host=str(data["kiosk_host"]),
            lemon_kiosk_port=int(data["kiosk_port"]),
            lemon_poll_enabled=bool(data["poll_enabled"]),
        )
    except (OSError, ValueError, KeyError, TypeError):
        # Niets bewaard (of onleesbaar): dan geldt config.yaml.
        return settings


def save_kiosk_settings(settings: Settings, *, host: str, port: int, poll_enabled: bool) -> Settings:
    """Controleert en bewaart de instellingen; geeft de nieuwe instellingen
    terug, die meteen gelden (zonder herstart)."""
    host = host.strip()
    if host:
        try:
            ipaddress.ip_address(host)
        except ValueError:
            raise InvalidKioskSettingsError("Vul een IP-adres in, bv. 10.12.0.170.") from None
        if not is_local_client(host, settings.extra_allowed_networks):
            raise InvalidKioskSettingsError("Dat is een internetadres: de kiosk moet in het eigen netwerk staan.")
    elif poll_enabled:
        raise InvalidKioskSettingsError("Vul eerst het IP-adres van de kiosk in.")
    if not 1 <= port <= 65535:
        raise InvalidKioskSettingsError("De poort moet tussen 1 en 65535 liggen.")

    path = kiosk_settings_path(settings)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        json.dumps({"kiosk_host": host, "kiosk_port": port, "poll_enabled": poll_enabled}, indent=2),
        encoding="utf-8",
    )
    tmp.replace(path)
    return dataclasses.replace(
        settings, lemon_kiosk_host=host, lemon_kiosk_port=port, lemon_poll_enabled=poll_enabled
    )
