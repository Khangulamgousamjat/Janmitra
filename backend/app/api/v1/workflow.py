"""Phase 9 FastAPI routes: Assignments, State Actions, Clarifications, Notes, SLA & Audit."""

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_permissions, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.core.security import constant_time_equals, ensure_utc
from app.db.enums import ActorType, RoleCode
from app.db.session import get_db
from app.models.governance import AuditEvent
from app.models.workflow import Notification
from app.schemas.workflow import (
    AssignGrievanceRequest,
    CreateClarificationRequest,
    CreateInternalNoteRequest,
    StaffActionRequest,
)
from app.services import workflow_service

workflow_router = APIRouter(tags=["workflow"])

DbDep = Annotated[Session, Depends(get_db)]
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
AssignDep = Annotated[AuthContext, Depends(require_permissions("grievance.assign"))]
AuditReadDep = Annotated[AuthContext, Depends(require_permissions("audit.read"))]


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


@workflow_router.post("/grievances/{public_ref}/assign")
def assign_grievance(
    public_ref: str,
    payload: AssignGrievanceRequest,
    request: Request,
    db: DbDep,
    ctx: AssignDep,
) -> dict[str, Any]:
    try:
        assignee_uuid = uuid.UUID(payload.assignee_user_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid assignee user ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    data = workflow_service.assign_grievance(
        db,
        raw_ref=public_ref,
        actor_user=ctx.user,
        actor_role=ctx.role,
        assignee_user_id=assignee_uuid,
        assignment_type_str=payload.assignment_type,
        reason=payload.reason,
        expected_version=payload.expected_version,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Grievance assigned.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@workflow_router.post("/grievances/{public_ref}/actions")
def post_staff_action(
    public_ref: str,
    payload: StaffActionRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = workflow_service.apply_staff_action(
        db,
        raw_ref=public_ref,
        actor_user=ctx.user,
        actor_role=ctx.role,
        actor_permissions=ctx.permissions,
        action=payload.action,
        reason=payload.reason,
        expected_version=payload.expected_version,
        require_verification=payload.require_verification,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Action recorded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@workflow_router.post("/grievances/{public_ref}/clarifications", status_code=201)
def create_clarification(
    public_ref: str,
    payload: CreateClarificationRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = workflow_service.create_clarification_request(
        db,
        raw_ref=public_ref,
        actor_user=ctx.user,
        actor_role=ctx.role,
        question=payload.question,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Clarification requested (SLA continues unmodified).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@workflow_router.post("/grievances/{public_ref}/notes", status_code=201)
def create_note(
    public_ref: str,
    payload: CreateInternalNoteRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = workflow_service.add_internal_note(
        db,
        raw_ref=public_ref,
        actor_user=ctx.user,
        body=payload.body,
    )
    return make_success_response(
        data=data,
        message="Internal staff note saved.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@workflow_router.post("/admin/sla/run-escalations")
def trigger_sla_escalations(request: Request, db: DbDep, _ctx: AuditReadDep) -> dict[str, Any]:
    data = workflow_service.run_idempotent_sla_escalations(db, correlation_id=_cid(request))
    return make_success_response(
        data=data,
        message="SLA escalation check completed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@workflow_router.post("/internal/cron/sla-escalations")
def cron_sla_escalations(
    request: Request,
    db: DbDep,
    x_cron_secret: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    """Fail-closed cron endpoint for automated hourly PRE_BREACH_75 + SLA_BREACH checks."""
    expected = get_settings().cron_secret.strip()
    if (
        not expected
        or not x_cron_secret
        or not constant_time_equals(x_cron_secret.strip(), expected)
    ):
        raise AppError(
            message="Unauthorized cron trigger.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    data = workflow_service.run_idempotent_sla_escalations(db, correlation_id=_cid(request))
    return make_success_response(
        data=data,
        message="Scheduled SLA escalation sweep completed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@workflow_router.get("/admin/audit-events")
def list_audit_events(
    request: Request,
    db: DbDep,
    _ctx: AuditReadDep,
    actor_type: Annotated[str | None, Query(max_length=40)] = None,
) -> dict[str, Any]:
    stmt = select(AuditEvent).order_by(AuditEvent.occurred_at.desc()).limit(50)
    if actor_type and actor_type.strip():
        normalized = actor_type.strip().upper()
        if normalized == "HUMAN":
            stmt = stmt.where(
                AuditEvent.actor_type.notin_([ActorType.AI_SYSTEM, ActorType.SYSTEM])
            )
        else:
            try:
                stmt = stmt.where(AuditEvent.actor_type == ActorType(normalized))
            except ValueError:
                return make_success_response(
                    data={"items": [], "total": 0},
                    message="Audit events loaded.",
                    correlation_id=_cid(request),
                    schema_version=get_settings().schema_version,
                )
    rows = db.scalars(stmt).all()
    items = []
    for r in rows:
        ts_iso = ensure_utc(r.occurred_at).isoformat()  # type: ignore[union-attr]
        after = r.after_json if isinstance(r.after_json, dict) else {}
        ai_actor_log = None
        if r.actor_type == ActorType.AI_SYSTEM:
            ai_actor_log = after.get("ai_actor_log") or {
                "actor": "AI_SYSTEM",
                "model": str(after.get("model") or "rule-engine-v1"),
                "confidence": float(after.get("confidence", 0.0) or 0.0),
                "timestamp": ts_iso,
                "reasoning": str(r.reason or r.action),
            }
        items.append(
            {
                "id": str(r.id),
                "actor": r.actor_type.value,
                "actor_type": r.actor_type.value,
                "action": r.action,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "outcome": r.outcome,
                "reason": r.reason,
                "ai_actor_log": ai_actor_log,
                "correlation_id": r.correlation_id,
                "occurred_at": ts_iso,
            }
        )
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Audit events loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@workflow_router.get("/admin/notifications/outbox")
def list_outbox(request: Request, db: DbDep, _ctx: AuditReadDep) -> dict[str, Any]:
    rows = db.scalars(select(Notification).order_by(Notification.created_at.desc()).limit(50)).all()
    items = [
        {
            "id": str(r.id),
            "event_type": r.event_type,
            "channel": r.channel.value,
            "status": r.status,
            "payload_safe": r.payload_safe_json,
            "created_at": ensure_utc(r.created_at).isoformat(),  # type: ignore[union-attr]
        }
        for r in rows
    ]
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Notification outbox loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
