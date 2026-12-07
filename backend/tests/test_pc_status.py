"""Startscherm van de pc: kiosk en telefoons in één oogopslag, zonder
pincode, maar enkel voor de pc zelf (127.0.0.1)."""
from __future__ import annotations

import dataclasses

from fastapi.testclient import TestClient

from app.main import create_app
from app.services.lemon_service import LemonInbox
from tests.devices import paired

KIOSK_IP = "192.168.1.50"
PLAYER = "21552882-bcff-4abf-801a-08a47e64caa6"


def _session(session_id="s1"):
    return {"sessionId": session_id, "players": [{"id": PLAYER, "firstName": "Voornaam", "lastName": "Achternaam"}]}


def _pc(app) -> TestClient:
    return TestClient(app, client=("127.0.0.1", 50000))


def test_only_the_pc_itself_may_ask(client):
    assert client.get("/api/pc/status").status_code == 403  # vanaf het netwerk (192.168.1.20)
    assert _pc(client.app).get("/api/pc/status").status_code == 200


def test_nothing_configured_yet(client):
    status = _pc(client.app).get("/api/pc/status").json()
    assert status == {
        "kiosk": {"configured": False, "last_contact": None, "error": None},
        "phones": {"paired": 0, "last_active": None},
    }


def test_kiosk_contact_and_phones(test_settings):
    settings = dataclasses.replace(test_settings, lemon_kiosk_host=KIOSK_IP)
    with TestClient(create_app(settings), client=("192.168.1.20", 50000)) as client:
        paired(client, "host-1")
        TestClient(client.app, client=(KIOSK_IP, 50000)).post("/api/lemon/session", json=_session())

        status = _pc(client.app).get("/api/pc/status").json()
        assert status["kiosk"]["configured"] is True
        assert status["kiosk"]["last_contact"] is not None and status["kiosk"]["error"] is None
        assert status["phones"]["paired"] == 1 and status["phones"]["last_active"] is not None
        assert "Voornaam" not in str(status)  # nooit namen

        # Een geweigerde poging (verkeerd adres) is de toestand van nu.
        TestClient(client.app, client=("192.168.1.99", 50000)).post("/api/lemon/session", json=_session("s2"))
        assert "Geweigerd" in _pc(client.app).get("/api/pc/status").json()["kiosk"]["error"]


def test_an_empty_get_answer_still_counts_as_contact():
    inbox = LemonInbox()
    assert inbox.last_contact_at is None
    inbox.mark_contact()
    assert inbox.last_contact_at is not None


def test_admin_actions_say_whether_they_came_from_the_pc_or_a_phone(client, db_session, admin_employee):
    # Inloggen op het beheerscherm: één keer op de pc zelf, één keer via een telefoon.
    _pc(client.app).post("/api/auth/login", json={"pincode": "1234"})
    client.post("/api/auth/login", json={"pincode": "1234"})  # 192.168.1.20

    from app.models import EventModel

    sources = [e.source for e in db_session.query(EventModel).filter_by(event_type="INLOGGEN").order_by(EventModel.id)]
    assert sources == ["admin-pc", "admin-telefoon"]
