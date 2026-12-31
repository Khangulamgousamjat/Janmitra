"""Extension 03 (HackFusion 4.0): Multi-Department Task Dependencies & Hand-Off Loop Engine.

Core invariants:
1. Linked tasks share the parent grievance's ID & history, each with owner dept, deadline & status.
2. Dependency graph is a strict DAG (circular dependencies rejected with 422 CYCLIC_DEPENDENCY).
3. Tasks with no incomplete prerequisites are READY immediately (parallel execution).
   Tasks waiting on prerequisites are BLOCKED until all prerequisites are COMPLETED.
4. Attempting an unchanged transfer back to a previously visited department (A -> B -> A)
   trips the circuit-breaker immediately: transfer is STOPPED, full history is preserved,
   an Escalation is opened, and accountability is assigned to a Senior Officer (D020).
5. Hard safety cap (MAX_TOTAL_HOPS = 4) also stops endless ping-pong even with trivial notes.
6. The parent grievance CANNOT be RESOLVED or CLOSED until all required tasks are complete.
"""

from __future__ import annotations

import hashlib
import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import (
    AccountStatus,
    ActorType,
    NotificationChannel,
    RoleCode,
)
from app.models.governance import AuditEvent
from app.models.grievance import Grievance, GrievanceStatusHistory
from app.models.identity import Department, Role, User, UserRoleAssignment
from app.models.task_coordination import (
    GrievanceTask,
    GrievanceTaskDependency,
    GrievanceTaskTransfer,
    TaskClashEvent,
)
from app.models.workflow import Escalation, Notification

COORDINATION_DEPT_CODE = "D020"  # District Grievance Coordination Cell (senior fallback owner)
MAX_TOTAL_HOPS = 4
DONE_TASK_STATUSES: frozenset[str] = frozenset({"COMPLETED", "CANCELLED_BY_SENIOR"})


def _sanitize_ref(raw: str) -> str:
    return re.sub(r"\s+", "", raw).upper()


def _fingerprint(note: str | None, progress_version: int) -> str:
    clean = re.sub(r"\s+", " ", (note or "").strip().lower())
    return hashlib.sha256(f"v{progress_version}:{clean}".encode("utf-8")).hexdigest()


def _get_grievance(db: Session, raw_ref: str) -> Grievance:
    ref = _sanitize_ref(raw_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    return grv


def _get_dept_by_code(db: Session, code: str) -> Department:
    clean = code.strip().upper()
    dept = db.scalar(select(Department).where(Department.source_department_id == clean))
    if dept is None:
        raise AppError(
            message=f"Unknown department code '{clean}'.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    return dept


def _pick_senior_officer(db: Session) -> User | None:
    """Select an active senior officer (State Admin -> Developer Main Admin -> fallback None)."""
    for rcode in (RoleCode.STATE_ADMIN, RoleCode.DEVELOPER_MAIN_ADMIN):
        role = db.scalar(select(Role).where(Role.code == rcode))
        if role is None:
            continue
        user = db.scalar(
            select(User)
            .join(UserRoleAssignment, UserRoleAssignment.user_id == User.id)
            .where(
                UserRoleAssignment.role_id == role.id,
                UserRoleAssignment.status == "ACTIVE",
                User.account_status == AccountStatus.ACTIVE,
            )
            .order_by(User.created_at.asc())
            .limit(1)
        )
        if user is not None:
            return user
    return None


def _detect_cycle(edges: dict[str, list[str]]) -> bool:
    """Return True if directed graph node -> [prerequisites] contains a cycle."""
    # 0 = unvisited, 1 = visiting, 2 = visited
    state: dict[str, int] = {}

    def dfs(node: str) -> bool:
        st = state.get(node, 0)
        if st == 1:
            return True
        if st == 2:
            return False
        state[node] = 1
        for nxt in edges.get(node, []):
            if dfs(nxt):
                return True
        state[node] = 2
        return False

    return any(dfs(n) for n in list(edges.keys()))


def _actor_type(role: RoleCode) -> ActorType:
    if role == RoleCode.DEVELOPER_MAIN_ADMIN:
        return ActorType.DEVELOPER_MAIN_ADMIN
    if role == RoleCode.STATE_ADMIN:
        return ActorType.STATE_ADMIN
    if role == RoleCode.DISTRICT_MUNICIPAL_ADMIN:
        return ActorType.DISTRICT_MUNICIPAL_ADMIN
    return ActorType.SYSTEM


def _recompute_blocked_and_ready(
    db: Session,
    *,
    grievance_id: uuid.UUID,
    actor_user_id: uuid.UUID | None,
    actor_type: ActorType,
    correlation_id: str,
) -> list[str]:
    """Recompute READY vs BLOCKED across all non-completed, non-escalated tasks. Returns unblocked codes."""
    tasks = db.scalars(
        select(GrievanceTask).where(GrievanceTask.grievance_id == grievance_id)
    ).all()
    by_id = {t.id: t for t in tasks}
    deps = db.scalars(
        select(GrievanceTaskDependency).where(
            GrievanceTaskDependency.grievance_id == grievance_id
        )
    ).all()
    prereq_map: dict[uuid.UUID, list[GrievanceTask]] = {t.id: [] for t in tasks}
    for d in deps:
        if d.depends_on_task_id in by_id:
            prereq_map.setdefault(d.task_id, []).append(by_id[d.depends_on_task_id])

    unblocked: list[str] = []
    for t in tasks:
        if t.status in DONE_TASK_STATUSES or t.status in {"IN_PROGRESS", "ESCALATED_LOOP_STOPPED"}:
            continue
        prereqs = prereq_map.get(t.id, [])
        all_done = all(p.status in DONE_TASK_STATUSES for p in prereqs)
        if t.status == "BLOCKED" and all_done:
            t.status = "READY"
            t.version += 1
            unblocked.append(t.task_code)
            db.add(
                GrievanceStatusHistory(
                    grievance_id=grievance_id,
                    from_status=db.get(Grievance, grievance_id).status,  # type: ignore[union-attr]
                    to_status=db.get(Grievance, grievance_id).status,  # type: ignore[union-attr]
                    actor_type=actor_type,
                    actor_id=actor_user_id,
                    reason_code="TASK_UNBLOCKED",
                    reason_text=f"Task {t.task_code} ({t.title}) is now READY — all prerequisites completed.",
                )
            )
            db.add(
                AuditEvent(
                    actor_type=actor_type,
                    actor_id=actor_user_id,
                    action="TASK_UNBLOCKED",
                    entity_type="grievance_task",
                    entity_id=str(t.id),
                    after_json={"task_code": t.task_code, "status": "READY"},
                    correlation_id=correlation_id,
                    outcome="SUCCESS",
                )
            )
        elif t.status == "READY" and not all_done:
            t.status = "BLOCKED"
            t.version += 1
    return unblocked


def create_linked_tasks(
    db: Session,
    *,
    public_ref: str,
    task_items: list[dict[str, Any]],
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
) -> dict[str, Any]:
    grv = _get_grievance(db, public_ref)
    existing_tasks = db.scalars(
        select(GrievanceTask).where(GrievanceTask.grievance_id == grv.id)
    ).all()
    existing_by_code = {t.task_code.upper(): t for t in existing_tasks}
    existing_deps = db.scalars(
        select(GrievanceTaskDependency).where(GrievanceTaskDependency.grievance_id == grv.id)
    ).all()
    id_to_code = {t.id: t.task_code.upper() for t in existing_tasks}

    # Build full proposed graph (existing + incoming) for strict cycle detection
    graph: dict[str, list[str]] = {code: [] for code in existing_by_code}
    for dep in existing_deps:
        src_c = id_to_code.get(dep.task_id)
        dst_c = id_to_code.get(dep.depends_on_task_id)
        if src_c and dst_c:
            graph.setdefault(src_c, []).append(dst_c)

    incoming_codes: set[str] = set()
    for item in task_items:
        code = item["task_code"].strip().upper()
        if code in existing_by_code or code in incoming_codes:
            raise AppError(
                message=f"Duplicate task code '{code}' on grievance {grv.public_reference}.",
                error_code=ErrorCode.CONFLICT,
                status_code=409,
            )
        incoming_codes.add(code)
        graph[code] = [d.strip().upper() for d in (item.get("depends_on_task_codes") or [])]

    all_known_codes = set(existing_by_code.keys()) | incoming_codes
    for code, prereqs in graph.items():
        for pr in prereqs:
            if pr not in all_known_codes:
                raise AppError(
                    message=f"Task '{code}' references unknown prerequisite task '{pr}'.",
                    error_code=ErrorCode.VALIDATION_ERROR,
                    status_code=422,
                )
            if pr == code:
                raise AppError(
                    message=f"Task '{code}' cannot depend on itself.",
                    error_code=ErrorCode.VALIDATION_ERROR,
                    status_code=422,
                    details={"error_code": "CYCLIC_DEPENDENCY"},
                )

    if _detect_cycle(graph):
        raise AppError(
            message="Circular task dependency detected. Tasks must form an acyclic chain.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
            details={"error_code": "CYCLIC_DEPENDENCY"},
        )

    now = datetime.now(UTC)
    created_map: dict[str, GrievanceTask] = {}
    for item in task_items:
        code = item["task_code"].strip().upper()
        dept = _get_dept_by_code(db, item["department_code"])
        prereq_codes = [d.strip().upper() for d in (item.get("depends_on_task_codes") or [])]
        initial_status = "BLOCKED" if prereq_codes else "READY"
        t = GrievanceTask(
            grievance_id=grv.id,
            task_code=code,
            title=item["title"].strip(),
            description=(item.get("description") or "").strip() or None,
            required=bool(item.get("required", True)),
            owner_department_id=dept.id,
            owner_department_code=dept.source_department_id,
            due_at=now + timedelta(days=int(item.get("sla_days", 3))),
            status=initial_status,
            progress_fingerprint=_fingerprint("", 0),
            progress_version=0,
            created_by=actor_user.id,
            estimated_duration_hours=int(item.get("estimated_duration_hours", 4)),
            buffer_hours=int(item.get("buffer_hours", 2)),
            work_type=str(item.get("work_type") or "GENERAL"),
            access_mode=str(item.get("access_mode") or "SHARED_SITE"),
            site_key=(str(item["site_key"]).strip().upper().replace(" ", "-")[:120] if item.get("site_key") else None),
            site_lat=float(item["site_lat"]) if item.get("site_lat") is not None else None,
            site_lng=float(item["site_lng"]) if item.get("site_lng") is not None else None,
            resource_tag=(str(item["resource_tag"]).strip().upper()[:48] if item.get("resource_tag") else None),
            emergency_24x7=bool(item.get("emergency_24x7", False)),
        )
        db.add(t)
        db.flush()
        created_map[code] = t

    merged_map = {**existing_by_code, **created_map}
    for item in task_items:
        code = item["task_code"].strip().upper()
        t_obj = created_map[code]
        for pr in (item.get("depends_on_task_codes") or []):
            pr_obj = merged_map[pr.strip().upper()]
            db.add(
                GrievanceTaskDependency(
                    grievance_id=grv.id,
                    task_id=t_obj.id,
                    depends_on_task_id=pr_obj.id,
                )
            )
    db.flush()

    _recompute_blocked_and_ready(
        db,
        grievance_id=grv.id,
        actor_user_id=actor_user.id,
        actor_type=_actor_type(actor_role),
        correlation_id=correlation_id,
    )
    db.add(
        AuditEvent(
            actor_type=_actor_type(actor_role),
            actor_id=actor_user.id,
            action="LINKED_TASKS_CREATED",
            entity_type="grievance",
            entity_id=str(grv.id),
            after_json={"task_codes": list(created_map.keys())},
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return get_grievance_tasks_payload(db, public_ref=grv.public_reference, include_internal=True)


def create_burst_pipe_demo_tasks(
    db: Session,
    *,
    public_ref: str,
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
) -> dict[str, Any]:
    """One-click Extension 03 Demo Check template: Water + Electricity parallel; Road waits on Water."""
    items = [
        {
            "task_code": "T1",
            "title": "Water Supply: Repair burst pipeline",
            "description": "Stop the water leak and restore main pipeline before road surface work begins.",
            "department_code": "D002",
            "sla_days": 2,
            "required": True,
            "depends_on_task_codes": [],
            "estimated_duration_hours": 4,
            "buffer_hours": 2,
            "work_type": "WATER_EXCAVATION",
            "access_mode": "EXCLUSIVE_DIG",
            "site_key": "WARD-5:STATION-ROAD",
            "resource_tag": "EXCAVATOR",
        },
        {
            "task_code": "T2",
            "title": "Electricity: Inspect damaged streetlight",
            "description": "Runs in parallel with Water repair — check pole safety and wiring.",
            "department_code": "D005",
            "sla_days": 2,
            "required": True,
            "depends_on_task_codes": [],
            "estimated_duration_hours": 3,
            "buffer_hours": 1,
            "work_type": "GENERAL",
            "access_mode": "SHARED_SITE",
            "site_key": "WARD-5:STATION-ROAD",
            "resource_tag": "LADDER_VAN",
        },
        {
            "task_code": "T3",
            "title": "Public Works: Repair damaged road surface",
            "description": "Must WAIT until T1 (Water pipe repair) is completed.",
            "department_code": "D001",
            "sla_days": 3,
            "required": True,
            "depends_on_task_codes": ["T1"],
            "estimated_duration_hours": 4,
            "buffer_hours": 2,
            "work_type": "ROAD_PAVING",
            "access_mode": "EXCLUSIVE_DIG",
            "site_key": "WARD-5:STATION-ROAD",
            "resource_tag": "PAVER_MACHINE",
        },
    ]
    return create_linked_tasks(
        db,
        public_ref=public_ref,
        task_items=items,
        actor_user=actor_user,
        actor_role=actor_role,
        correlation_id=correlation_id,
    )


def update_task_status(
    db: Session,
    *,
    public_ref: str,
    task_code: str,
    action: str,
    note: str,
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
) -> dict[str, Any]:
    grv = _get_grievance(db, public_ref)
    clean_code = task_code.strip().upper()
    task = db.scalar(
        select(GrievanceTask).where(
            GrievanceTask.grievance_id == grv.id,
            GrievanceTask.task_code == clean_code,
        )
    )
    if task is None:
        raise AppError(
            message=f"Task '{clean_code}' not found on {grv.public_reference}.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )

    clean_note = note.strip()
    now = datetime.now(UTC)

    # Check live prerequisites for START / COMPLETE
    deps = db.scalars(
        select(GrievanceTaskDependency).where(GrievanceTaskDependency.task_id == task.id)
    ).all()
    blocking_tasks = []
    for d in deps:
        p = db.get(GrievanceTask, d.depends_on_task_id)
        if p is not None and p.status not in DONE_TASK_STATUSES:
            blocking_tasks.append(f"{p.task_code} ({p.owner_department_code}: {p.status})")

    if action in {"START", "COMPLETE"}:
        if task.status == "ESCALATED_LOOP_STOPPED":
            raise AppError(
                message=(
                    f"Task {task.task_code} is frozen after a hand-off loop escalation. "
                    "A senior officer must resolve the escalation before continuing."
                ),
                error_code=ErrorCode.POLICY_CONFLICT,
                status_code=409,
            )
        if blocking_tasks:
            raise AppError(
                message=(
                    f"Task {task.task_code} ({task.title}) cannot proceed yet — "
                    f"waiting for prerequisite(s): {', '.join(blocking_tasks)}."
                ),
                error_code=ErrorCode.POLICY_CONFLICT,
                status_code=409,
                details={"blocking_tasks": blocking_tasks},
            )

    if action == "START":
        if task.status in DONE_TASK_STATUSES:
            raise AppError(
                message=f"Task {task.task_code} is already {task.status}.",
                error_code=ErrorCode.POLICY_CONFLICT,
                status_code=409,
            )
        task.status = "IN_PROGRESS"
        if clean_note:
            task.progress_version += 1
            task.progress_note = clean_note
            task.progress_fingerprint = _fingerprint(clean_note, task.progress_version)

    elif action == "RECORD_PROGRESS":
        if len(clean_note) < 3:
            raise AppError(
                message="Provide a substantive progress note (at least 3 characters).",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        task.progress_version += 1
        task.progress_note = clean_note
        task.progress_fingerprint = _fingerprint(clean_note, task.progress_version)

    elif action == "COMPLETE":
        if len(clean_note) < 3:
            raise AppError(
                message="Provide a completion note before marking a task complete.",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        task.status = "COMPLETED"
        task.progress_version += 1
        task.progress_note = clean_note
        task.progress_fingerprint = _fingerprint(clean_note, task.progress_version)
        task.completed_by = actor_user.id
        task.completed_at = now

    elif action == "CANCEL":
        if actor_role not in {RoleCode.STATE_ADMIN, RoleCode.DEVELOPER_MAIN_ADMIN}:
            raise AppError(
                message="Only a senior officer can cancel a required linked task.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )
        if len(clean_note) < 5:
            raise AppError(
                message="Provide a reason for cancelling this task.",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        task.status = "CANCELLED_BY_SENIOR"
        task.progress_note = clean_note

    task.version += 1
    unblocked = _recompute_blocked_and_ready(
        db,
        grievance_id=grv.id,
        actor_user_id=actor_user.id,
        actor_type=_actor_type(actor_role),
        correlation_id=correlation_id,
    )
    db.add(
        AuditEvent(
            actor_type=_actor_type(actor_role),
            actor_id=actor_user.id,
            action=f"TASK_{action}",
            entity_type="grievance_task",
            entity_id=str(task.id),
            after_json={"task_code": task.task_code, "status": task.status, "unblocked": unblocked},
            reason=clean_note or None,
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return get_grievance_tasks_payload(db, public_ref=grv.public_reference, include_internal=True)


def transfer_task_with_loop_guard(
    db: Session,
    *,
    public_ref: str,
    task_code: str,
    to_department_code: str,
    reason: str,
    progress_note: str | None,
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
) -> dict[str, Any]:
    """Transfer task across departments; STOP unchanged A -> B -> A loops and alert Senior Officer."""
    grv = _get_grievance(db, public_ref)
    clean_code = task_code.strip().upper()
    task = db.scalar(
        select(GrievanceTask).where(
            GrievanceTask.grievance_id == grv.id,
            GrievanceTask.task_code == clean_code,
        )
    )
    if task is None:
        raise AppError(
            message=f"Task '{clean_code}' not found on {grv.public_reference}.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    if task.status in DONE_TASK_STATUSES:
        raise AppError(
            message=f"Cannot transfer finished task {task.task_code}.",
            error_code=ErrorCode.POLICY_CONFLICT,
            status_code=409,
        )
    if task.status == "ESCALATED_LOOP_STOPPED":
        raise AppError(
            message=(
                f"Task {task.task_code} is already stopped for hand-off loop escalation. "
                "A senior officer must assign the final responsible department."
            ),
            error_code=ErrorCode.POLICY_CONFLICT,
            status_code=409,
        )

    to_dept = _get_dept_by_code(db, to_department_code)
    from_code = task.owner_department_code
    to_code = to_dept.source_department_id
    if from_code == to_code:
        raise AppError(
            message=f"Task {task.task_code} is already assigned to {to_code}.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )

    clean_note = (progress_note or "").strip()
    fp_before = task.progress_fingerprint
    progress_made = bool(clean_note and len(clean_note) >= 5 and clean_note != (task.progress_note or "").strip())
    new_prog_ver = task.progress_version + 1 if progress_made else task.progress_version
    fp_after = _fingerprint(clean_note, new_prog_ver) if progress_made else fp_before

    history = db.scalars(
        select(GrievanceTaskTransfer)
        .where(GrievanceTaskTransfer.task_id == task.id)
        .order_by(GrievanceTaskTransfer.hop_no.asc())
    ).all()
    next_hop = (history[-1].hop_no + 1) if history else 1

    # Build departments visited since the LAST substantive progress change (starting from initial owner)
    visited_unchanged: set[str] = {from_code}
    for h in reversed(history):
        if h.progress_made:
            break
        visited_unchanged.add(h.from_department_code)
        visited_unchanged.add(h.to_department_code)

    unchanged_loop = (not progress_made) and (to_code in visited_unchanged)
    exceeded_max_hops = next_hop > MAX_TOTAL_HOPS

    now = datetime.now(UTC)
    if unchanged_loop or exceeded_max_hops:
        # CIRCUIT BREAKER TRIPS: Stop transfer, freeze task, assign Senior Officer (D020), keep history!
        senior_user = _pick_senior_officer(db)
        senior_dept = db.scalar(
            select(Department).where(Department.source_department_id == COORDINATION_DEPT_CODE)
        )
        senior_dept_code = senior_dept.source_department_id if senior_dept else COORDINATION_DEPT_CODE
        senior_label = senior_user.display_name if senior_user else f"Senior Officer ({senior_dept_code})"
        loop_chain = " -> ".join(
            [h.from_department_code for h in history if h.outcome == "ACCEPTED"][:1]
            + [h.to_department_code for h in history if h.outcome == "ACCEPTED"]
            + [to_code]
        ) or f"{from_code} -> {to_code}"

        trigger_rule = (
            "UNCHANGED_HANDOFF_LOOP_CIRCUIT_BREAKER"
            if unchanged_loop
            else "MAX_TRANSFER_HOPS_EXCEEDED"
        )
        esc = Escalation(
            grievance_id=grv.id,
            escalation_type="HANDOFF_LOOP_STOPPED",
            from_scope=f"{task.task_code}: {loop_chain}",
            to_scope=f"SENIOR_OFFICER:{senior_label} ({senior_dept_code})",
            trigger_rule=trigger_rule,
            status="OPEN",
            detected_at=now,
        )
        db.add(esc)
        db.flush()

        db.add(
            GrievanceTaskTransfer(
                task_id=task.id,
                grievance_id=grv.id,
                hop_no=next_hop,
                from_department_code=from_code,
                to_department_code=to_code,
                reason=reason.strip(),
                progress_made=progress_made,
                progress_note_snapshot=clean_note or None,
                progress_fingerprint_before=fp_before,
                progress_fingerprint_after=fp_after,
                outcome="BLOCKED_LOOP_STOPPED",
                triggered_escalation_id=esc.id,
                transferred_by=actor_user.id,
                transferred_at=now,
            )
        )
        task.status = "ESCALATED_LOOP_STOPPED"
        task.loop_detected = True
        task.senior_owner_user_id = senior_user.id if senior_user else None
        task.senior_department_code = senior_dept_code
        task.escalation_id = esc.id
        task.version += 1

        db.add(
            Notification(
                user_id=senior_user.id if senior_user else None,
                grievance_id=grv.id,
                event_type="TASK_HANDOFF_LOOP_ALERT",
                channel=NotificationChannel.IN_APP,
                payload_safe_json={
                    "public_reference": grv.public_reference,
                    "task_code": task.task_code,
                    "loop_chain": loop_chain,
                    "assigned_senior": senior_label,
                    "senior_department_code": senior_dept_code,
                },
                status="PENDING",
                created_at=now,
            )
        )
        db.add(
            GrievanceStatusHistory(
                grievance_id=grv.id,
                from_status=grv.status,
                to_status=grv.status,
                actor_type=ActorType.SYSTEM,
                actor_id=actor_user.id,
                reason_code="HANDOFF_LOOP_STOPPED",
                reason_text=(
                    f"Transfer loop stopped on {task.task_code} ({loop_chain}). "
                    f"Responsibility assigned to {senior_label} ({senior_dept_code})."
                ),
            )
        )
        db.add(
            AuditEvent(
                actor_type=_actor_type(actor_role),
                actor_id=actor_user.id,
                action="TASK_HANDOFF_LOOP_STOPPED",
                entity_type="grievance_task",
                entity_id=str(task.id),
                after_json={
                    "task_code": task.task_code,
                    "blocked_transfer": f"{from_code} -> {to_code}",
                    "loop_chain": loop_chain,
                    "senior_owner": senior_label,
                    "senior_department_code": senior_dept_code,
                    "escalation_id": str(esc.id),
                    "trigger_rule": trigger_rule,
                },
                reason=reason.strip(),
                correlation_id=correlation_id,
                outcome="ESCALATED",
            )
        )
        db.commit()
        payload = get_grievance_tasks_payload(db, public_ref=grv.public_reference, include_internal=True)
        return {
            "transfer_outcome": "BLOCKED_LOOP_STOPPED",
            "loop_detected": True,
            "loop_chain": loop_chain,
            "senior_responsible_name": senior_label,
            "senior_department_code": senior_dept_code,
            "escalation_id": str(esc.id),
            "message": (
                f"Hand-off loop stopped ({loop_chain}). Transfer to {to_code} was blocked and "
                f"responsibility was assigned to {senior_label} ({senior_dept_code})."
            ),
            **payload,
        }

    # Normal accepted transfer
    db.add(
        GrievanceTaskTransfer(
            task_id=task.id,
            grievance_id=grv.id,
            hop_no=next_hop,
            from_department_code=from_code,
            to_department_code=to_code,
            reason=reason.strip(),
            progress_made=progress_made,
            progress_note_snapshot=clean_note or None,
            progress_fingerprint_before=fp_before,
            progress_fingerprint_after=fp_after,
            outcome="ACCEPTED",
            transferred_by=actor_user.id,
            transferred_at=now,
        )
    )
    task.owner_department_id = to_dept.id
    task.owner_department_code = to_code
    task.transfer_count += 1
    if progress_made:
        task.progress_version = new_prog_ver
        task.progress_note = clean_note
        task.progress_fingerprint = fp_after
    task.version += 1

    db.add(
        AuditEvent(
            actor_type=_actor_type(actor_role),
            actor_id=actor_user.id,
            action="TASK_TRANSFERRED",
            entity_type="grievance_task",
            entity_id=str(task.id),
            after_json={
                "task_code": task.task_code,
                "from": from_code,
                "to": to_code,
                "hop_no": next_hop,
                "progress_made": progress_made,
            },
            reason=reason.strip(),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    payload = get_grievance_tasks_payload(db, public_ref=grv.public_reference, include_internal=True)
    return {
        "transfer_outcome": "ACCEPTED",
        "loop_detected": False,
        "message": f"Task {task.task_code} transferred from {from_code} to {to_code} (hop {next_hop}).",
        **payload,
    }


def resolve_loop_escalation(
    db: Session,
    *,
    public_ref: str,
    task_code: str,
    final_department_code: str,
    reason: str,
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
) -> dict[str, Any]:
    """Senior officer assigns final accountable department and resumes a loop-stopped task."""
    if actor_role not in {RoleCode.STATE_ADMIN, RoleCode.DEVELOPER_MAIN_ADMIN}:
        raise AppError(
            message="Only a senior officer (State Admin or Developer Main Admin) can resolve a hand-off loop escalation.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    grv = _get_grievance(db, public_ref)
    clean_code = task_code.strip().upper()
    task = db.scalar(
        select(GrievanceTask).where(
            GrievanceTask.grievance_id == grv.id,
            GrievanceTask.task_code == clean_code,
        )
    )
    if task is None or task.status != "ESCALATED_LOOP_STOPPED":
        raise AppError(
            message="No active loop escalation found for this task.",
            error_code=ErrorCode.POLICY_CONFLICT,
            status_code=409,
        )

    final_dept = _get_dept_by_code(db, final_department_code)
    now = datetime.now(UTC)
    prev_code = task.owner_department_code

    last_hop = db.scalars(
        select(GrievanceTaskTransfer)
        .where(GrievanceTaskTransfer.task_id == task.id)
        .order_by(GrievanceTaskTransfer.hop_no.desc())
        .limit(1)
    ).first()
    next_hop = (last_hop.hop_no + 1) if last_hop else 1

    db.add(
        GrievanceTaskTransfer(
            task_id=task.id,
            grievance_id=grv.id,
            hop_no=next_hop,
            from_department_code=prev_code,
            to_department_code=final_dept.source_department_id,
            reason=f"[SENIOR DECISION] {reason.strip()}",
            progress_made=True,
            progress_note_snapshot=reason.strip(),
            progress_fingerprint_before=task.progress_fingerprint,
            progress_fingerprint_after=_fingerprint(reason.strip(), task.progress_version + 1),
            outcome="SENIOR_REASSIGNED",
            triggered_escalation_id=task.escalation_id,
            transferred_by=actor_user.id,
            transferred_at=now,
        )
    )

    task.owner_department_id = final_dept.id
    task.owner_department_code = final_dept.source_department_id
    task.progress_version += 1
    task.progress_note = f"Senior decision: {reason.strip()}"
    task.progress_fingerprint = _fingerprint(reason.strip(), task.progress_version)
    task.status = "READY"
    task.version += 1

    if task.escalation_id:
        esc = db.get(Escalation, task.escalation_id)
        if esc:
            esc.status = "RESOLVED"
            esc.acknowledged_at = now

    _recompute_blocked_and_ready(
        db,
        grievance_id=grv.id,
        actor_user_id=actor_user.id,
        actor_type=_actor_type(actor_role),
        correlation_id=correlation_id,
    )
    db.add(
        AuditEvent(
            actor_type=_actor_type(actor_role),
            actor_id=actor_user.id,
            action="TASK_LOOP_ESCALATION_RESOLVED",
            entity_type="grievance_task",
            entity_id=str(task.id),
            after_json={
                "task_code": task.task_code,
                "final_department": final_dept.source_department_id,
                "status": task.status,
            },
            reason=reason.strip(),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return get_grievance_tasks_payload(db, public_ref=grv.public_reference, include_internal=True)


def assert_all_required_tasks_complete(db: Session, grievance_id: uuid.UUID) -> None:
    """Hard completion gate: parent grievance stays open until all required tasks finish.

    Zero effect when a grievance has NO linked tasks (100% backward compatible).
    """
    incomplete = db.scalars(
        select(GrievanceTask).where(
            GrievanceTask.grievance_id == grievance_id,
            GrievanceTask.required.is_(True),
            GrievanceTask.status.not_in(DONE_TASK_STATUSES),
        )
    ).all()
    if not incomplete:
        return
    details = [
        f"{t.task_code} ({t.owner_department_code}: {t.status})"
        for t in incomplete
    ]
    raise AppError(
        message=(
            "Cannot resolve or close this grievance until all required linked tasks are completed. "
            f"Pending: {', '.join(details)}."
        ),
        error_code=ErrorCode.POLICY_CONFLICT,
        status_code=409,
        details={"incomplete_tasks": details},
    )


def get_grievance_tasks_payload(
    db: Session,
    *,
    public_ref: str,
    include_internal: bool = False,
) -> dict[str, Any]:
    grv = _get_grievance(db, public_ref)
    tasks = db.scalars(
        select(GrievanceTask)
        .where(GrievanceTask.grievance_id == grv.id)
        .order_by(GrievanceTask.task_code.asc())
    ).all()
    deps = db.scalars(
        select(GrievanceTaskDependency).where(GrievanceTaskDependency.grievance_id == grv.id)
    ).all()
    transfers = db.scalars(
        select(GrievanceTaskTransfer)
        .where(GrievanceTaskTransfer.grievance_id == grv.id)
        .order_by(GrievanceTaskTransfer.transferred_at.asc(), GrievanceTaskTransfer.hop_no.asc())
    ).all()

    dept_names = {d.source_department_id: d.name for d in db.scalars(select(Department)).all()}
    id_to_code = {t.id: t.task_code for t in tasks}
    deps_by_task: dict[uuid.UUID, list[str]] = {t.id: [] for t in tasks}
    for d in deps:
        if d.depends_on_task_id in id_to_code:
            deps_by_task.setdefault(d.task_id, []).append(id_to_code[d.depends_on_task_id])

    transfers_by_task: dict[uuid.UUID, list[dict[str, Any]]] = {t.id: [] for t in tasks}
    for tr in transfers:
        transfers_by_task.setdefault(tr.task_id, []).append(
            {
                "hop_no": tr.hop_no,
                "from_department_code": tr.from_department_code,
                "to_department_code": tr.to_department_code,
                "reason": tr.reason if include_internal else "Department coordination update",
                "progress_made": tr.progress_made,
                "outcome": tr.outcome,
                "transferred_at": ensure_utc(tr.transferred_at).isoformat() if tr.transferred_at else None,
            }
        )

    user_name_cache: dict[uuid.UUID, str] = {}

    def _uname(uid: uuid.UUID | None) -> str | None:
        if not uid:
            return None
        if uid not in user_name_cache:
            u = db.get(User, uid)
            user_name_cache[uid] = u.display_name if u else "Senior Officer"
        return user_name_cache[uid]

    task_ids = {t.id for t in tasks}
    clash_rows = (
        db.scalars(
            select(TaskClashEvent).where(
                TaskClashEvent.status == "OPEN",
                (TaskClashEvent.task_a_id.in_(task_ids)) | (TaskClashEvent.task_b_id.in_(task_ids)),
            )
        ).all()
        if task_ids
        else []
    )
    clashes_by_task: dict[uuid.UUID, list[dict[str, Any]]] = {t.id: [] for t in tasks}
    for c in clash_rows:
        for tid in (c.task_a_id, c.task_b_id):
            if tid in clashes_by_task:
                clashes_by_task[tid].append(
                    {
                        "id": str(c.id),
                        "clash_type": c.clash_type,
                        "severity": c.severity,
                        # Privacy guarantee: NEVER expose other grievance IDs or internal reasons to citizens!
                        "reason": (
                            c.site_match_reason
                            if include_internal
                            else "Rescheduled due to municipal utility coordination in your area."
                        ),
                    }
                )

    items: list[dict[str, Any]] = []
    for t in tasks:
        prereq_codes = sorted(deps_by_task.get(t.id, []))
        waiting_on = [
            p.task_code
            for p in tasks
            if p.task_code in prereq_codes and p.status not in DONE_TASK_STATUSES
        ]
        items.append(
            {
                "id": str(t.id),
                "task_code": t.task_code,
                "title": t.title,
                "description": t.description,
                "required": t.required,
                "owner_department_code": t.owner_department_code,
                "owner_department_name": dept_names.get(t.owner_department_code, t.owner_department_code),
                "senior_department_code": t.senior_department_code,
                "senior_owner_name": _uname(t.senior_owner_user_id)
                if t.senior_owner_user_id
                else (f"Coordination Cell ({t.senior_department_code})" if t.senior_department_code else None),
                "status": t.status,
                "due_at": ensure_utc(t.due_at).isoformat() if t.due_at else None,
                "depends_on": prereq_codes,
                "waiting_on": waiting_on,
                "can_start_now": t.status == "READY" and len(waiting_on) == 0,
                "progress_note": t.progress_note if include_internal else None,
                "transfer_count": t.transfer_count,
                "loop_detected": t.loop_detected,
                "escalation_id": str(t.escalation_id) if t.escalation_id else None,
                "completed_at": ensure_utc(t.completed_at).isoformat() if t.completed_at else None,
                "transfers": transfers_by_task.get(t.id, []),
                # Scheduling fields (safe for both staff & citizen; clashes sanitized for citizen)
                "scheduled_start_at": ensure_utc(t.scheduled_start_at).isoformat() if t.scheduled_start_at else None,
                "scheduled_end_at": ensure_utc(t.scheduled_end_at).isoformat() if t.scheduled_end_at else None,
                "estimated_duration_hours": t.estimated_duration_hours,
                "buffer_hours": t.buffer_hours,
                "work_type": t.work_type,
                "access_mode": t.access_mode,
                "site_key": t.site_key if include_internal else None,
                "resource_tag": t.resource_tag if include_internal else None,
                "schedule_priority_score": t.schedule_priority_score if include_internal else 0,
                "defer_count": t.defer_count,
                "is_critical_path": t.is_critical_path if include_internal else False,
                "schedule_status": t.schedule_status,
                "schedule_locked": t.schedule_locked if include_internal else False,
                "open_clashes": clashes_by_task.get(t.id, []),
            }
        )

    incomplete_req = [t for t in tasks if t.required and t.status not in DONE_TASK_STATUSES]
    return {
        "public_reference": grv.public_reference,
        "parent_status": grv.status.value,
        "total_tasks": len(items),
        "can_close_parent": len(incomplete_req) == 0,
        "incomplete_required_count": len(incomplete_req),
        "ready_now": [i for i in items if i["status"] == "READY"],
        "blocked": [i for i in items if i["status"] == "BLOCKED"],
        "in_progress": [i for i in items if i["status"] == "IN_PROGRESS"],
        "escalated": [i for i in items if i["status"] == "ESCALATED_LOOP_STOPPED"],
        "completed": [i for i in items if i["status"] in DONE_TASK_STATUSES],
        "tasks": items,
    }
