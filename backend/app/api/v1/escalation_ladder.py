"""Extension 07 (HackFusion 4.0) FastAPI Router: Reopening & 3-Tier SLA Escalation Ladder."""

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
from app.services import escalation_ladder_service as svc

escalation_ladder_router = APIRouter(tags=["escalation_ladder"])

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


class LadderDisputeRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=1000)
    trigger_ref: str | None = Field(default=None, max_length=100)
    simulated_now: str | None = Field(default=None, max_length=64)
    supervisor_hours: float = Field(default=24.0, ge=1.0, le=168.0)
    senior_hours: float = Field(default=12.0, ge=1.0, le=168.0)


class LadderClockTickRequest(BaseModel):
    simulated_now: str = Field(..., min_length=10, max_length=64)
    supervisor_hours: float = Field(default=24.0, ge=1.0, le=168.0)
    senior_hours: float = Field(default=12.0, ge=1.0, le=168.0)


@escalation_ladder_router.post("/grievances/{public_ref}/ladder/dispute")
def ladder_dispute_reopen(
    public_ref: str,
    payload: LadderDisputeRequest,
    request: Request,
    db: DbDep,
    ctx: AuthDep,
) -> dict[str, Any]:
    data = svc.reopen_and_escalate_dispute(
        db,
        public_ref=public_ref,
        reason=payload.reason,
        trigger_ref=payload.trigger_ref,
        simulated_now=payload.simulated_now,
        actor_user=ctx.user,
        actor_role=ctx.role,
        supervisor_hours=payload.supervisor_hours,
        senior_hours=payload.senior_hours,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=data["message"],
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@escalation_ladder_router.post("/grievances/{public_ref}/ladder/tick-clock")
def ladder_tick_clock(
    public_ref: str,
    payload: LadderClockTickRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = svc.tick_simulated_clock_for_sla(
        db,
        public_ref=public_ref,
        simulated_now=payload.simulated_now,
        actor_user=ctx.user,
        actor_role=ctx.role,
        supervisor_hours=payload.supervisor_hours,
        senior_hours=payload.senior_hours,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=data["message"],
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@escalation_ladder_router.get("/grievances/{public_ref}/ladder/timeline")
def ladder_timeline(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: AuthDep,
    simulated_now: Annotated[str | None, Query(max_length=64)] = None,
) -> dict[str, Any]:
    ref = public_ref.strip().upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    if ctx.role == RoleCode.CITIZEN and grv.citizen_user_id != ctx.user.id:
        raise AppError(
            message="You do not have permission to view this grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    data = svc.get_escalation_timeline(db, public_ref=ref, simulated_now=simulated_now)
    return make_success_response(
        data=data,
        message="Escalation ladder timeline loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
