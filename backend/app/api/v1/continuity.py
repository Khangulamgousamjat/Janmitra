"""Extension 05 (HackFusion 4.0) FastAPI Router: Silent Citizens & Poor Connectivity."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_auth, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.enums import RoleCode
from app.db.session import get_db
from app.models.grievance import Grievance
from app.services import continuity_service as svc

continuity_router = APIRouter(tags=["continuity"])

DbDep = Annotated[Session, Depends(get_db)]
AuthDep = Annotated[AuthContext, Depends(require_auth)]
StaffDep = Annotated[
    AuthContext,
    Depends(
        require_roles(
            RoleCode.DISTRICT_MUNICIPAL_ADMIN,
            RoleCode.STATE_ADMIN,
            RoleCode.DEVELOPER_MAIN_ADMIN,
        )
    ),
]


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


class SilentCitizenSweepRequest(BaseModel):
    reminder_after_hours: float = Field(default=24.0, ge=0.0, le=720.0)
    escalate_after_hours: float = Field(default=48.0, ge=0.0, le=1440.0)


@continuity_router.get("/grievances/submissions/status/{idempotency_key}")
def get_submission_idempotency_status(
    idempotency_key: str,
    request: Request,
    db: DbDep,
) -> dict[str, Any]:
    """Let a reconnecting client check if an interrupted submission already succeeded."""
    data = svc.lookup_submission_by_idempotency_key(db, idempotency_key)
    return make_success_response(
        data=data,
        message=(
            f"Submission already saved as {data['public_reference']}."
            if data["found"]
            else "Submission not yet committed on server — safe to retry with same Idempotency-Key."
        ),
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@continuity_router.post("/continuity/silent-citizens/sweep")
def trigger_silent_citizen_sweep(
    payload: SilentCitizenSweepRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    """Run idempotent reminder + urgent escalation sweep (never auto-closes silent cases!)."""
    data = svc.run_silent_citizen_sweep(
        db,
        reminder_after_hours=payload.reminder_after_hours,
        escalate_after_hours=payload.escalate_after_hours,
        actor_user_id=ctx.user.id,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=(
            f"Sweep completed: {data['reminders_sent']} reminder(s) sent, "
            f"{data['urgent_escalations_created']} urgent case(s) flagged for human attention, "
            "0 auto-closed."
        ),
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@continuity_router.get("/continuity/silent-citizens/reminders")
def list_silent_citizen_reminders(
    request: Request,
    db: DbDep,
    _ctx: StaffDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> dict[str, Any]:
    data = svc.list_reminders(db, limit=limit)
    return make_success_response(
        data=data,
        message="Silent citizen reminders loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@continuity_router.get("/grievances/{public_ref}/continuity")
def get_case_continuity(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: AuthDep,
) -> dict[str, Any]:
    ref = public_ref.strip().upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    if ctx.role == RoleCode.CITIZEN and grv.citizen_user_id != ctx.user.id:
        raise AppError(
            message="You do not have permission to access this grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    data = svc.list_reminders(db, public_ref=ref)
    return make_success_response(
        data={**data, "public_reference": ref, "current_status": grv.status.value},
        message="Case continuity and silence-handling log loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
