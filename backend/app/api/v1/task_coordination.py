"""Extension 03 (HackFusion 4.0) FastAPI Router: Multi-Department Task Dependencies & Loop Guard."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_auth, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.enums import RoleCode
from app.db.session import get_db
from app.models.grievance import Grievance
from app.schemas.task_coordination import (
    CreateTasksRequest,
    ResolveLoopEscalationRequest,
    TaskStatusActionRequest,
    TaskTransferRequest,
)
from app.services import task_coordination_service as svc

task_coordination_router = APIRouter(tags=["task_coordination"])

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


@task_coordination_router.get("/grievances/{public_ref}/tasks")
def get_grievance_tasks(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: AuthDep,
) -> dict[str, Any]:
    """List linked tasks split into Ready Now, Blocked, In Progress, Escalated, and Completed."""
    ref = public_ref.strip().upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    if ctx.role == RoleCode.CITIZEN and grv.citizen_user_id != ctx.user.id:
        raise AppError(
            message="You do not have permission to access this grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    include_internal = ctx.role != RoleCode.CITIZEN
    data = svc.get_grievance_tasks_payload(
        db, public_ref=ref, include_internal=include_internal
    )
    return make_success_response(
        data=data,
        message="Linked tasks loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/grievances/{public_ref}/tasks", status_code=201)
def create_grievance_tasks(
    public_ref: str,
    payload: CreateTasksRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = svc.create_linked_tasks(
        db,
        public_ref=public_ref,
        task_items=[t.model_dump() for t in payload.tasks],
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Linked tasks created with dependency checks.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/grievances/{public_ref}/tasks/demo-burst-pipe", status_code=201)
def create_burst_pipe_demo(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    """One-click Burst Pipe Demo Check preset: Water & Electricity READY; Road BLOCKED on Water."""
    data = svc.create_burst_pipe_demo_tasks(
        db,
        public_ref=public_ref,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Burst pipe multi-department tasks created (T1 Water & T2 Electricity ready; T3 Road blocked on T1).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/grievances/{public_ref}/tasks/{task_code}/status")
def act_on_task_status(
    public_ref: str,
    task_code: str,
    payload: TaskStatusActionRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = svc.update_task_status(
        db,
        public_ref=public_ref,
        task_code=task_code,
        action=payload.action,
        note=payload.note,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=f"Task {task_code.upper()} updated ({payload.action}).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/grievances/{public_ref}/tasks/{task_code}/transfer")
def transfer_task(
    public_ref: str,
    task_code: str,
    payload: TaskTransferRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = svc.transfer_task_with_loop_guard(
        db,
        public_ref=public_ref,
        task_code=task_code,
        to_department_code=payload.to_department_code,
        reason=payload.reason,
        progress_note=payload.progress_note,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=data["message"],
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/grievances/{public_ref}/tasks/{task_code}/resolve-escalation")
def resolve_task_loop_escalation(
    public_ref: str,
    task_code: str,
    payload: ResolveLoopEscalationRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = svc.resolve_loop_escalation(
        db,
        public_ref=public_ref,
        task_code=task_code,
        final_department_code=payload.final_department_code,
        reason=payload.reason,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=f"Loop escalation on {task_code.upper()} resolved by senior officer.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
