"""Scan and verdict handling for the testsprong host screen.

Wires the pure domain rules (app.domain.status) to the database, keeping at
most one open scan per device and logging every step.

Niets heeft een tijdslimiet: een oordeel (1e/2e poging) niet, een speler
die al geslaagd is niet (open tot "Gesprongen" of "Geen sprong": het scherm
kan niet weten of en waar hij sprong), en een speler die vandaag niet meer
mag ook niet (open tot "Geen sprong", dat zijn game aan de kiosk stopt). Komt er intussen een nieuwe speler, dan
vervangt die de openstaande: de vorige behoudt gewoon zijn status (gelogd
als GEANNULEERD).
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.domain.calendar import local_today
from app.domain.status import Status, Verdict, apply_verdict
from app.models import DailyStatusModel, PendingScanModel
from app.services.common import get_or_create_wristband, log_event, now_utc, read_effective_status
from app.services.errors import NoPendingScanError, WrongResolutionPathError

# Elke scan opent iets dat de host zelf afsluit: NOG_NIET_GESPRONGEN/HERKANSING
# wachten op een oordeel, GESLAAGD op "Gesprongen" of "Geen sprong", en
# NIET_GESLAAGD op "Geen sprong" (de speler mag niet springen, maar zijn game
# aan de kiosk loopt wel: die knop stopt ze).
_PENDING_STATUSES = {Status.NOG_NIET_GESPRONGEN, Status.HERKANSING, Status.GESLAAGD, Status.NIET_GESLAAGD}
_VERDICT_STATUSES = {Status.NOG_NIET_GESPRONGEN, Status.HERKANSING}
_VERDICT_STATUS_VALUES = {s.value for s in _VERDICT_STATUSES}


@dataclass(frozen=True)
class ScanResult:
    wristband_id: str
    status: Status
    requires_verdict: bool
    requires_practice_ack: bool
    expires_at: datetime | None


def _open_scan(db: Session, device_id: str) -> PendingScanModel | None:
    """De openstaande speler van dit toestel, of None. Verloopt nooit."""
    return db.get(PendingScanModel, device_id)


def _close_for_new_scan(db: Session, pending: PendingScanModel) -> None:
    # Geen oordeel en geen "Gesprongen": de speler behoudt zijn status.
    log_event(
        db, event_type="GEANNULEERD", wristband_id=pending.wristband_id, source=pending.device_id,
        detail={"reden": "nieuwe scan zonder oordeel"},
    )
    db.delete(pending)
    db.flush()


def _close_on_other_devices(db: Session, *, wristband_id: str, device_id: str) -> None:
    """Een speler van de kiosk verschijnt op elk hostscherm tegelijk. Is hij
    op één toestel afgehandeld, dan mag een ander toestel hem niet nog eens
    beoordelen (dat zou als tweede poging tellen)."""
    others = db.execute(
        select(PendingScanModel).where(
            PendingScanModel.wristband_id == wristband_id, PendingScanModel.device_id != device_id
        )
    ).scalars()
    for other in others:
        if other.status_snapshot in _VERDICT_STATUS_VALUES:
            log_event(
                db, event_type="GEANNULEERD", wristband_id=wristband_id, source=other.device_id,
                detail={"reden": "al afgehandeld op ander toestel"},
            )
        db.delete(other)


def register_scan(
    db: Session, *, wristband_id: str, device_id: str, timeout_seconds: int, tz: ZoneInfo
) -> ScanResult:
    now = now_utc()
    today = local_today(now, tz)

    previous = _open_scan(db, device_id)
    if previous is not None:
        _close_for_new_scan(db, previous)

    get_or_create_wristband(db, wristband_id)
    status, _ = read_effective_status(db, wristband_id, today)
    log_event(
        db, event_type="SCAN", wristband_id=wristband_id, source=device_id,
        detail={"status": status.value},
    )

    if status not in _PENDING_STATUSES:
        db.commit()
        return ScanResult(wristband_id, status, False, False, None)

    # De kolom is verplicht (oudere databases), maar een openstaande speler
    # verloopt niet meer: de host sluit hem altijd zelf af.
    expires_at = now + timedelta(seconds=timeout_seconds)
    db.add(PendingScanModel(
        device_id=device_id, wristband_id=wristband_id,
        status_snapshot=status.value, created_at=now, expires_at=expires_at,
    ))
    db.commit()

    requires_verdict = status in _VERDICT_STATUSES
    return ScanResult(
        wristband_id=wristband_id,
        status=status,
        requires_verdict=requires_verdict,
        requires_practice_ack=(status is Status.GESLAAGD),
        expires_at=None,
    )


@dataclass(frozen=True)
class VerdictOutcome:
    wristband_id: str
    new_status: Status


def submit_verdict(db: Session, *, device_id: str, verdict: Verdict, tz: ZoneInfo) -> VerdictOutcome:
    now = now_utc()
    today = local_today(now, tz)

    pending = _open_scan(db, device_id)
    if pending is None:
        db.commit()
        raise NoPendingScanError("Geen openstaande speler op dit toestel.")
    if pending.status_snapshot not in _VERDICT_STATUS_VALUES:
        raise WrongResolutionPathError(
            "Dit bandje wacht niet op een oordeel; gebruik de bevestigingsknop."
        )

    wristband_id = pending.wristband_id
    status, row = read_effective_status(db, wristband_id, today)
    result = apply_verdict(status, verdict)

    if row is None:
        row = DailyStatusModel(wristband_id=wristband_id, status_date=today)
        db.add(row)
    row.status = result.new_status.value
    row.updated_at = now
    row.updated_by_employee_id = None
    row.reason = None

    db.delete(pending)
    _close_on_other_devices(db, wristband_id=wristband_id, device_id=device_id)
    log_event(
        db, event_type="OORDEEL", wristband_id=wristband_id, source=device_id,
        detail={
            "verdict": verdict.value,
            "oude_status": status.value,
            "nieuwe_status": result.new_status.value,
        },
    )
    db.commit()
    return VerdictOutcome(wristband_id=wristband_id, new_status=result.new_status)


def submit_practice_ack(db: Session, *, device_id: str) -> str:
    """"Gesprongen" bij een speler die al geslaagd is (Ski Jump of cliff
    jump). Geeft de bandje-ID terug, voor het stopbericht aan de kiosk."""
    pending = _open_scan(db, device_id)
    if pending is None:
        db.commit()
        raise NoPendingScanError("Geen openstaande speler op dit toestel.")
    if pending.status_snapshot != Status.GESLAAGD.value:
        raise WrongResolutionPathError("Dit bandje heeft een oordeel nodig (groen/rood).")

    wristband_id = pending.wristband_id
    db.delete(pending)
    _close_on_other_devices(db, wristband_id=wristband_id, device_id=device_id)
    log_event(db, event_type="OEFENSPRONG", wristband_id=wristband_id, source=device_id)
    db.commit()
    return wristband_id


@dataclass(frozen=True)
class CancelOutcome:
    wristband_id: str
    # Staat dezelfde speler nog open op een ander hostscherm? Dan wordt hij
    # daar nog afgehandeld (zie routes_host.cancel_scan).
    open_elsewhere: bool


def cancel_scan(db: Session, *, device_id: str) -> CancelOutcome:
    """Discard the device's pending scan without any status change — for when
    the visitor scanned but didn't actually jump (changed their mind, called
    away, ...).
    """
    pending = _open_scan(db, device_id)
    if pending is None:
        db.commit()
        raise NoPendingScanError("Geen openstaande speler op dit toestel.")

    wristband_id = pending.wristband_id
    db.delete(pending)
    log_event(db, event_type="GEANNULEERD", wristband_id=wristband_id, source=device_id)
    db.commit()
    open_elsewhere = db.execute(
        select(PendingScanModel.device_id).where(PendingScanModel.wristband_id == wristband_id).limit(1)
    ).first() is not None
    return CancelOutcome(wristband_id=wristband_id, open_elsewhere=open_elsewhere)


def set_status_manually(
    db: Session, *, wristband_id: str, status: Status, reason: str | None, employee_id: int, source: str,
    tz: ZoneInfo, close_open_scans: bool = False,
) -> Status:
    """Een vaste medewerker of de beheerder zet de status van vandaag zelf
    (beheerscherm, of het potloodje op het hostscherm). Geeft de oude status
    terug. Met close_open_scans vervallen openstaande scans van dit bandje op
    alle hostschermen: die hoorden nog bij de oude status (het hostscherm dat
    de wijziging deed, opent de speler daarna opnieuw)."""
    today = local_today(now_utc(), tz)
    get_or_create_wristband(db, wristband_id)
    old_status, row = read_effective_status(db, wristband_id, today)

    if row is None:
        row = DailyStatusModel(wristband_id=wristband_id, status_date=today)
        db.add(row)
    row.status = status.value
    row.updated_at = now_utc()
    row.updated_by_employee_id = employee_id
    row.reason = reason

    if close_open_scans:
        for pending in db.execute(
            select(PendingScanModel).where(PendingScanModel.wristband_id == wristband_id)
        ).scalars():
            db.delete(pending)

    log_event(
        db, event_type="HANDMATIGE_WIJZIGING", wristband_id=wristband_id, source=source,
        employee_id=employee_id,
        detail={"oude_status": old_status.value, "nieuwe_status": status.value, "reden": reason},
    )
    db.commit()
    return old_status
