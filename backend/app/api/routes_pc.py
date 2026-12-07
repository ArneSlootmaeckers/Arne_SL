"""Startscherm van de pc (frontend/pc/): kiosk en telefoons in één
oogopslag, zonder pincode. Enkel voor de pc zelf (127.0.0.1, de
snelkoppeling): een telefoon of ander toestel op het netwerk krijgt dit niet.
Bevat geen spelers en geen namen, enkel tijdstippen en aantallen."""
from __future__ import annotations

import ipaddress

from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import Settings
from app.dependencies import get_db, get_settings
from app.models import PairedDeviceModel
from app.services.errors import PermissionDeniedError

router = APIRouter(prefix="/api/pc", tags=["pc"])


def _from_this_pc(request: Request) -> bool:
    host = request.client.host if request.client else None
    try:
        return host is not None and ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


@router.get("/status")
def pc_status(
    request: Request, db: Session = Depends(get_db), settings: Settings = Depends(get_settings)
) -> dict:
    if not _from_this_pc(request):
        raise PermissionDeniedError("Enkel op de pc zelf.")

    inbox = request.app.state.lemon_inbox
    attempts = inbox.attempts()
    error = None
    if settings.lemon_kiosk_host:
        if settings.lemon_poll_enabled and inbox.poll_error:
            error = inbox.poll_error
        elif attempts and not attempts[0]["ok"]:
            error = attempts[0]["result"]

    paired, last_active = db.execute(
        select(func.count(PairedDeviceModel.device_id), func.max(PairedDeviceModel.last_seen_at))
    ).one()
    return {
        "kiosk": {
            "configured": bool(settings.lemon_kiosk_host),
            "last_contact": inbox.last_contact_at,
            "error": error,
        },
        "phones": {"paired": paired, "last_active": last_active},
    }
