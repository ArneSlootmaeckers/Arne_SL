"""Pydantic request/response models for the API."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.domain.status import Status, Verdict


def _required_reason(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("Vul een reden in.")
    return value


class ScanRequest(BaseModel):
    wristband_id: str


class ScanResponse(BaseModel):
    wristband_id: str
    status: Status
    requires_verdict: bool
    requires_practice_ack: bool
    expires_at: datetime | None = None
    # Ingevuld zodra de status al vaststaat (GESLAAGD/NIET_GESLAAGD): het
    # hostscherm doet dan meteen ook de Ski Jump-toegangscontrole, zonder
    # apart scherm/scan aan de Ski Jump zelf.
    ski_jump_toegestaan: bool | None = None
    ski_jump_reden: str | None = None


class VerdictResponse(BaseModel):
    status: Status
    ski_jump_toegestaan: bool | None = None
    ski_jump_reden: str | None = None


class VerdictRequest(BaseModel):
    verdict: Verdict


class DeviceNameRequest(BaseModel):
    name: str = Field(max_length=40)


class KioskSettingsRequest(BaseModel):
    kiosk_host: str = Field(default="", max_length=64)
    kiosk_port: int = 4100
    poll_enabled: bool = False


class PairRequest(BaseModel):
    code: str = Field(max_length=16)
    name: str = Field(default="", max_length=40)


class PairResponse(BaseModel):
    device_id: str
    token: str


class PairingCodeResponse(BaseModel):
    code: str
    expires_at: datetime


class PairedDeviceResponse(BaseModel):
    device_id: str
    name: str | None
    paired_at: datetime
    last_seen_at: datetime


class GateScanRequest(BaseModel):
    wristband_id: str


class GateScanResponse(BaseModel):
    wristband_id: str
    status: Status
    allowed: bool
    reason: str | None = None


class LoginRequest(BaseModel):
    pincode: str


class LoginResponse(BaseModel):
    token: str
    employee_id: int
    name: str
    role: str
    short_pincode: bool = False


class GroupPincodeRequest(BaseModel):
    pincode: str = Field(max_length=64)


class GroupResponse(BaseModel):
    role: str
    label: str
    active: bool


class ManualStatusRequest(BaseModel):
    status: Status
    # Verplicht: zo staat in het logboek altijd waarom een status met de hand
    # veranderd werd.
    reason: str = Field(max_length=200)

    @field_validator("reason")
    @classmethod
    def _reason_required(cls, value: str) -> str:
        return _required_reason(value)


class HostStatusRequest(BaseModel):
    """Potloodje op het hostscherm: nieuwe status + pincode van een vaste
    medewerker of de beheerder (enkel voor deze ene wijziging)."""
    wristband_id: str = Field(min_length=1, max_length=64)
    status: Status
    reason: str = Field(max_length=200)
    pincode: str = Field(min_length=1, max_length=64)

    @field_validator("reason")
    @classmethod
    def _reason_required(cls, value: str) -> str:
        return _required_reason(value)


class WristbandStatusResponse(BaseModel):
    wristband_id: str
    status: Status


class EventResponse(BaseModel):
    id: int
    timestamp: datetime
    event_type: str
    wristband_id: str | None
    source: str
    # Leesbare naam van het toestel achter `source`, als die ingesteld is.
    device_name: str | None = None
    employee_id: int | None
    group: str | None = None
    detail: dict
