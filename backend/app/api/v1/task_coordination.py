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
    AutoResolveScheduleRequest,
    CreateTasksRequest,
    OverrideClashRequest,
    ResolveLoopEscalationRequest,
    ScheduleTaskRequest,
    TaskStatusActionRequest,
    TaskTransferRequest,
    UpsertResourceLimitRequest,
)
from app.services import task_coordination_service as svc
from app.services import task_scheduler_service as sched_svc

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


# ---------------------------------------------------------------------------
# Extension 03 Update: Multi-Department Clash Handling & Job Scheduling Routes
# ---------------------------------------------------------------------------


@task_coordination_router.get("/schedule/board")
def get_schedule_board(
    request: Request,
    db: DbDep,
    ctx: StaffDep,
    department_code: str | None = None,
    site_key: str | None = None,
    severity: str | None = None,
) -> dict[str, Any]:
    """Staff-only Job Schedule & Clash Board (batched SQL, zero N+1)."""
    del ctx
    data = sched_svc.get_schedule_board_payload(
        db,
        department_code=department_code,
        site_key=site_key,
        severity=severity,
    )
    return make_success_response(
        data=data,
        message="Job schedule & clash board loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/schedule/auto-resolve")
def auto_resolve_schedule_route(
    payload: AutoResolveScheduleRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    """Run deterministic job scheduler globally or for one grievance (dry_run supported)."""
    data = sched_svc.auto_resolve_schedule(
        db,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
        public_ref=payload.public_ref,
        anchor_start_at=payload.anchor_start_at,
        dry_run=payload.dry_run,
    )
    label = "Preview computed" if payload.dry_run else "Schedule updated"
    return make_success_response(
        data=data,
        message=f"{label}: {data['scheduled_count']} scheduled, {data['clashes_resolved']} clash(es) resolved.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/schedule/demo-scenarios", status_code=201)
def load_schedule_demo_scenarios(
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    """One-click Judge Demo: creates cross-case clashes (Safety Hazard + Anti-Re-Dig + Excavator Cap)."""
    data = sched_svc.load_demo_clash_scenarios(
        db,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Demo clash scenarios created on Ward 5 · Station Road. Click Auto-Schedule to resolve.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.get("/schedule/resources")
def get_schedule_resources(
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    del ctx
    board = sched_svc.get_schedule_board_payload(db)
    return make_success_response(
        data={
            "resource_limits": board["resource_limits"],
            "defaults": board["defaults"],
            "departments": board["departments"],
        },
        message="Department resource limits loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.put("/schedule/resources/{dept_code}")
def upsert_schedule_resource(
    dept_code: str,
    payload: UpsertResourceLimitRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = sched_svc.upsert_resource_limit(
        db,
        department_code=dept_code,
        resource_tag=payload.resource_tag,
        max_concurrent=payload.max_concurrent,
        work_start_hour=payload.work_start_hour,
        work_end_hour=payload.work_end_hour,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=f"Updated {data['department_code']} {data['resource_tag']} cap to {data['max_concurrent']}.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/grievances/{public_ref}/tasks/{task_code}/schedule")
def schedule_task_route(
    public_ref: str,
    task_code: str,
    payload: ScheduleTaskRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    """Schedule a single task window & check all 5 clash types (supports dry_run)."""
    data = sched_svc.schedule_single_task(
        db,
        public_ref=public_ref,
        task_code=task_code,
        updates=payload.model_dump(exclude_unset=True),
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    msg = (
        f"Preview: {data['clash_count']} clash(es) detected."
        if payload.dry_run
        else (
            f"Saved with {data['clash_count']} open clash(es) — review or auto-schedule."
            if data["clash_count"] > 0
            else f"Task {task_code.upper()} scheduled with zero clashes."
        )
    )
    return make_success_response(
        data=data,
        message=msg,
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@task_coordination_router.post("/schedule/clashes/{clash_id}/override")
def override_clash_route(
    clash_id: str,
    payload: OverrideClashRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    """Senior Officer override for an OPEN scheduling clash with mandatory audit reason."""
    data = sched_svc.override_clash(
        db,
        clash_id=clash_id,
        reason=payload.reason,
        lock_both=payload.lock_both,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Scheduling clash overridden by senior officer.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
