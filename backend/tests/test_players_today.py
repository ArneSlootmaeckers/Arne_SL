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
    assert set(players[0]) == {"wristband_id", "last_activity", "last_source", "device_name", "status", "jumps"}


def test_students_may_see_the_list(client, student_employee):
    assert client.get("/api/admin/players/today", headers=_token(client, "2468")).status_code == 200


def test_not_without_logging_in(client):
    assert client.get("/api/admin/players/today").status_code == 401
