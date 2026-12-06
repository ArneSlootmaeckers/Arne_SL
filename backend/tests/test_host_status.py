"""Potloodje op het hostscherm: een vaste medewerker (of de beheerder) past
de status van de getoonde speler aan met de pincode van zijn groep. Bandjes
worden niet meer gescand, dus opzoeken op het beheerscherm lukt niet meer:
dit is de plek om een status aan te passen."""
from __future__ import annotations

import json

from app.models import EventModel, SessionModel
from tests.devices import paired

PLAYER = "21552882-bcff-4abf-801a-08a47e64caa6"


def _change(client, host, status, pincode, reason="Verkeerde knop"):
    body = {"wristband_id": PLAYER, "status": status, "pincode": pincode}
    if reason is not None:
        body["reason"] = reason
    return client.post("/api/host/status", json=body, headers=host)


def test_a_vaste_medewerker_changes_the_status(client, db_session, supervisor_employee):
    host = paired(client, "host-1")
    response = _change(client, host, "HERKANSING", "5678", reason="Verkeerde knop")
    assert response.status_code == 200
    assert response.json() == {"wristband_id": PLAYER, "status": "HERKANSING"}

    assert client.post("/api/host/scan", json={"wristband_id": PLAYER}, headers=host).json()["status"] == "HERKANSING"
    event = db_session.query(EventModel).filter_by(event_type="HANDMATIGE_WIJZIGING").one()
    assert event.employee_id == supervisor_employee.id
    assert event.source == "host-1"  # welk toestel, voor het logboek
    assert json.loads(event.detail) == {
        "oude_status": "NOG_NIET_GESPRONGEN", "nieuwe_status": "HERKANSING", "reden": "Verkeerde knop",
    }


def test_the_admin_may_too(client, admin_employee):
    host = paired(client, "host-1")
    assert _change(client, host, "GESLAAGD", "1234").status_code == 200


def test_students_may_not(client, student_employee):
    host = paired(client, "host-1")
    response = _change(client, host, "GESLAAGD", "2468")
    assert response.status_code == 403
    assert response.json()["detail"] == "Enkel vaste medewerkers en de beheerder kunnen de status aanpassen."
    assert client.post("/api/host/scan", json={"wristband_id": PLAYER}, headers=host).json()["status"] == "NOG_NIET_GESPRONGEN"


def test_a_wrong_pincode_is_refused_without_unpairing_the_phone(client, supervisor_employee):
    # 401 zou het hostscherm laten denken dat het toestel ontkoppeld is.
    host = paired(client, "host-1")
    response = _change(client, host, "GESLAAGD", "0000")
    assert response.status_code == 403
    assert response.json()["detail"] == "Onjuiste pincode."


def test_five_wrong_pincodes_block_like_the_login(client, supervisor_employee):
    host = paired(client, "host-1")
    for _ in range(5):
        _change(client, host, "GESLAAGD", "0000")
    assert _change(client, host, "GESLAAGD", "5678").status_code == 429


def test_only_a_paired_phone(client, supervisor_employee):
    assert _change(client, {}, "GESLAAGD", "5678").status_code == 401


def test_the_pincode_is_used_once_and_never_logs_in(client, db_session, supervisor_employee):
    host = paired(client, "host-1")
    _change(client, host, "GESLAAGD", "5678")
    assert db_session.query(SessionModel).count() == 0
    assert db_session.query(EventModel).filter_by(event_type="INLOGGEN").count() == 0


def test_open_scans_of_the_player_close_and_reopen_with_the_new_status(client, supervisor_employee):
    host1, host2 = paired(client, "host-1"), paired(client, "host-2")
    for host in (host1, host2):
        client.post("/api/host/scan", json={"wristband_id": PLAYER}, headers=host)

    _change(client, host1, "NIET_GESLAAGD", "5678")
    # De openstaande scans hoorden bij de oude status: geen oordeel meer op basis daarvan.
    for host in (host1, host2):
        assert client.post("/api/host/verdict", json={"verdict": "GROEN"}, headers=host).status_code == 409

    reopened = client.post("/api/host/scan", json={"wristband_id": PLAYER}, headers=host1).json()
    assert reopened["status"] == "NIET_GESLAAGD" and not reopened["requires_verdict"]


def test_the_admin_screen_override_still_works(client, supervisor_employee):
    token = client.post("/api/auth/login", json={"pincode": "5678"}).json()["token"]
    response = client.post(
        f"/api/admin/wristbands/{PLAYER}/status", json={"status": "GESLAAGD", "reason": "test"},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    host = paired(client, "host-1")
    assert client.post("/api/host/scan", json={"wristband_id": PLAYER}, headers=host).json()["status"] == "GESLAAGD"


def test_a_reason_is_required(client, supervisor_employee):
    host = paired(client, "host-1")
    for reason in (None, "", "   "):
        response = _change(client, host, "GESLAAGD", "5678", reason=reason)
        assert response.status_code == 422
        if reason is not None:
            assert response.json()["detail"] == "Vul een reden in."
