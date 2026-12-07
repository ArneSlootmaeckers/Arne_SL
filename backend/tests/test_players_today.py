"""Tabblad "Spelers" op het beheerscherm: wie vandaag aan de beurt kwam.
Bandjes worden niet meer gescand, dus opzoeken gaat via deze lijst. Er komt
niets nieuws bij: enkel de UUID, tijd, toestel en status (geen namen)."""
from __future__ import annotations

from tests.devices import paired

EMMA = "11111111-1111-4111-8111-111111111111"
LUCAS = "22222222-2222-4222-8222-222222222222"


def _token(client, pincode):
    return {"Authorization": "Bearer " + client.post("/api/auth/login", json={"pincode": pincode}).json()["token"]}


def test_lists_todays_players_newest_first(client, supervisor_employee):
    host = paired(client, "host-1")
    client.put("/api/host/device-name", json={"name": "Host 1"}, headers=host)
    for player, verdict in ((EMMA, "GROEN"), (LUCAS, "ROOD")):
        client.post("/api/host/scan", json={"wristband_id": player}, headers=host)
        client.post("/api/host/verdict", json={"verdict": verdict}, headers=host)

    players = client.get("/api/admin/players/today", headers=_token(client, "5678")).json()
    assert [p["wristband_id"] for p in players] == [LUCAS, EMMA]
    assert [p["status"] for p in players] == ["HERKANSING", "GESLAAGD"]
    assert {p["device_name"] for p in players} == {"Host 1"}
    assert all(p["jumps"] == 1 for p in players)
    # Enkel deze velden: geen namen of andere gegevens van de speler.
    assert set(players[0]) == {"wristband_id", "test", "last_activity", "last_source", "device_name", "status", "jumps"}
    assert not any(p["test"] for p in players)


def test_students_may_see_the_list(client, student_employee):
    assert client.get("/api/admin/players/today", headers=_token(client, "2468")).status_code == 200


def test_not_without_logging_in(client):
    assert client.get("/api/admin/players/today").status_code == 401


def test_the_test_player_is_marked_and_not_counted(client, admin_employee):
    from app.services import lemon_service

    host = paired(client, "host-1")
    admin = _token(client, "1234")
    client.post("/api/admin/lemon/test-session", headers=admin)
    test_id = client.get("/api/host/lemon/session", headers=host).json()["session"]["players"][0]["id"]
    assert lemon_service.is_test_player(test_id)
    client.app.state.lemon_inbox.is_kiosk_player = lambda _id: True  # (conftest doet dit al; voor de duidelijkheid)
    client.post("/api/host/scan", json={"wristband_id": test_id}, headers=host)
    client.post("/api/host/verdict", json={"verdict": "GROEN"}, headers=host)
    client.post("/api/host/scan", json={"wristband_id": EMMA}, headers=host)
    client.post("/api/host/verdict", json={"verdict": "GROEN"}, headers=host)

    players = {p["wristband_id"]: p for p in client.get("/api/admin/players/today", headers=admin).json()}
    assert players[test_id]["test"] is True and players[EMMA]["test"] is False

    from app.domain.calendar import local_today
    from app.services.common import now_utc

    today = local_today(now_utc(), client.app.state.settings.tz).isoformat()
    report = client.get(f"/api/admin/report?report_date={today}", headers=admin).json()
    assert report["totaal_testsprongen"] == 1 and report["geslaagd"] == 1  # enkel Emma
