"""Extension 07 (HackFusion 4.0): 3-Tier Reopening & SLA Escalation Ladder Service.

Ladder:
  DUTY_OFFICER -> SUPERVISOR -> SENIOR_OFFICER -> HUMAN_INTERVENTION

Guarantees:
1. Same grievance ID (`public_reference`), original submission age, evidence & history preserved.
2. Every previous deadline and escalation reason is permanently recorded.
3. Each trigger (dispute or missed SLA deadline) is processed STRICTLY ONCE via unique `trigger_key`.
4. New owner is notified (`Notification`) and assigned next deadline (`+24h` Supervisor, `+12h` Senior).
5. When Senior Officer misses their deadline, case is flagged for `HUMAN_INTERVENTION`.
6. Supports deterministic `simulated_now` clock for testing and Demo Check.
"""

from __future__ import annotations

import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import (
    AccountStatus,
    ActorType,
    GrievanceStatus,
    NotificationChannel,
    RoleCode,
    SlaState,
)
from app.models.escalation_ladder import GrievanceEscalationStep
from app.models.governance import AuditEvent
from app.models.grievance import (
    Assignment,
    CitizenDispute,
    Grievance,
    GrievanceStatusHistory,
    SlaInstance,
)
from app.models.identity import Role, User, UserRoleAssignment
from app.models.workflow import Escalation, EvidenceFile, Notification

DEFAULT_SUPERVISOR_HOURS = 24.0
DEFAULT_SENIOR_HOURS = 12.0


def _sanitize_ref(raw: str) -> str:
    return re.sub(r"\s+", "", raw).upper()


def _parse_sim_clock(raw: str | None) -> datetime:
    if not raw or not raw.strip():
        return datetime.now(UTC)
    s = raw.strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(s)
        return ensure_utc(dt) or datetime.now(UTC)
    except Exception as exc:
        raise AppError(
            message="Invalid simulated_now ISO timestamp.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc


def _get_grievance(db: Session, raw_ref: str) -> Grievance:
    ref = _sanitize_ref(raw_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    return grv


def _pick_owner_for_level(db: Session, level: str) -> tuple[uuid.UUID | None, str]:
    role_map = {
        "SUPERVISOR": (RoleCode.STATE_ADMIN, "Supervisor (District/State Cell)"),
        "SENIOR_OFFICER": (RoleCode.DEVELOPER_MAIN_ADMIN, "Senior Officer (Executive Desk)"),
        "HUMAN_INTERVENTION": (RoleCode.DEVELOPER_MAIN_ADMIN, "Human Intervention Panel"),
    }
    target_role, fallback_label = role_map.get(level, (RoleCode.STATE_ADMIN, level))
    role = db.scalar(select(Role).where(Role.code == target_role))
    if role is not None:
        u = db.scalar(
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
        if u is not None:
            return u.id, u.display_name
    return None, fallback_label


def _current_ladder_state(
    db: Session, grv: Grievance
) -> tuple[str, uuid.UUID | None, str, datetime | None, int]:
    """Return (current_level, owner_id, owner_name, active_due_at, next_step_no)."""
    steps = db.scalars(
        select(GrievanceEscalationStep)
        .where(GrievanceEscalationStep.grievance_id == grv.id)
        .order_by(GrievanceEscalationStep.step_no.asc())
    ).all()
    if steps:
        last = steps[-1]
        return (
            last.to_level,
            last.to_owner_id,
            last.to_owner_name,
            ensure_utc(last.next_due_at),
            last.step_no + 1,
        )

    active_asn = db.scalar(
        select(Assignment)
        .where(Assignment.grievance_id == grv.id, Assignment.active.is_(True))
        .limit(1)
    )
    owner_name = "Duty Officer"
    owner_id: uuid.UUID | None = None
    if active_asn:
        owner_id = active_asn.assignee_user_id
        u = db.get(User, owner_id)
        if u:
            owner_name = u.display_name

    sla = db.scalar(
        select(SlaInstance)
        .where(SlaInstance.grievance_id == grv.id)
        .order_by(SlaInstance.started_at.desc())
        .limit(1)
    )
    due = ensure_utc(sla.resolution_due_at) if sla else None
    return "DUTY_OFFICER", owner_id, owner_name, due, 1


def _next_level_for(current_level: str) -> str | None:
    if current_level == "DUTY_OFFICER":
        return "SUPERVISOR"
    if current_level == "SUPERVISOR":
        return "SENIOR_OFFICER"
    if current_level == "SENIOR_OFFICER":
        return "HUMAN_INTERVENTION"
    return None


def _evidence_count(db: Session, grievance_id: uuid.UUID) -> int:
    return int(
        db.scalar(
            select(func.count(EvidenceFile.id)).where(
                EvidenceFile.grievance_id == grievance_id,
                EvidenceFile.deleted_at.is_(None),
            )
        )
        or 0
    )


def _apply_escalation_step(
    db: Session,
    *,
    grv: Grievance,
    trigger_type: str,
    trigger_key: str,
    reason: str,
    now: datetime,
    actor_user_id: uuid.UUID | None,
    actor_type: ActorType,
    supervisor_hours: float,
    senior_hours: float,
    correlation_id: str,
    reopen_case: bool = False,
) -> tuple[bool, GrievanceEscalationStep | None]:
    """Process one escalation trigger STRICTLY ONCE. Returns (created, step)."""
    existing = db.scalar(
        select(GrievanceEscalationStep).where(GrievanceEscalationStep.trigger_key == trigger_key)
    )
    if existing is not None:
        return False, existing

    cur_level, cur_owner_id, cur_owner_name, prev_due, next_step_no = _current_ladder_state(db, grv)
    to_level = _next_level_for(cur_level)
    if to_level is None:
        return False, None

    to_owner_id, to_owner_name = _pick_owner_for_level(db, to_level)
    is_final_human = to_level == "HUMAN_INTERVENTION"
    if to_level == "SUPERVISOR":
        next_due: datetime | None = now + timedelta(hours=supervisor_hours)
    elif to_level == "SENIOR_OFFICER":
        next_due = now + timedelta(hours=senior_hours)
    else:
        next_due = None

    ev_count = _evidence_count(db, grv.id)
    prev_status = grv.status
    if reopen_case:
        grv.status = GrievanceStatus.REOPENED
        grv.version = int(grv.version or 1) + 1

    # Update active SlaInstance deadline while preserving previous_due on the escalation step!
    sla = db.scalar(
        select(SlaInstance)
        .where(SlaInstance.grievance_id == grv.id)
        .order_by(SlaInstance.started_at.desc())
        .limit(1)
    )
    if sla is not None:
        if next_due is not None:
            sla.resolution_due_at = next_due
            sla.state = SlaState.ACTIVE
            sla.calculated_at = now
        elif is_final_human:
            sla.state = SlaState.BREACHED
            sla.breached_at = sla.breached_at or now

    esc = Escalation(
        grievance_id=grv.id,
        escalation_type=(
            "HUMAN_INTERVENTION_REQUIRED"
            if is_final_human
            else ("DISPUTE_REOPEN_ESCALATION" if trigger_type == "CITIZEN_DISPUTE" else "SLA_TIER_ESCALATION")
        ),
        from_scope=f"{cur_level}:{cur_owner_name}",
        to_scope=f"{to_level}:{to_owner_name}",
        trigger_rule=trigger_key,
        status="OPEN",
        detected_at=now,
    )
    db.add(esc)
    db.flush()

    notif = Notification(
        user_id=to_owner_id,
        grievance_id=grv.id,
        event_type=f"ESCALATED_TO_{to_level}",
        channel=NotificationChannel.IN_APP,
        payload_safe_json={
            "public_reference": grv.public_reference,
            "trigger_type": trigger_type,
            "from_level": cur_level,
            "to_level": to_level,
            "to_owner_name": to_owner_name,
            "previous_due_at": prev_due.isoformat() if prev_due else None,
            "next_due_at": next_due.isoformat() if next_due else None,
            "flagged_human_intervention": is_final_human,
            "reason": reason[:200],
        },
        status="PENDING",
        created_at=now,
    )
    db.add(notif)
    db.flush()

    step = GrievanceEscalationStep(
        grievance_id=grv.id,
        step_no=next_step_no,
        trigger_type=trigger_type,
        trigger_key=trigger_key,
        from_level=cur_level,
        to_level=to_level,
        from_owner_id=cur_owner_id,
        from_owner_name=cur_owner_name,
        to_owner_id=to_owner_id,
        to_owner_name=to_owner_name,
        reason=reason.strip(),
        original_submitted_at=ensure_utc(grv.submitted_at or grv.created_at),
        previous_due_at=prev_due,
        next_due_at=next_due,
        evidence_count_snapshot=ev_count,
        escalation_id=esc.id,
        notification_id=notif.id,
        flagged_human_intervention=is_final_human,
        triggered_at=now,
    )
    db.add(step)

    hist_note = (
        f"Escalated {cur_level} -> {to_level} ({to_owner_name}) due to {trigger_type}. "
        f"Reason: {reason.strip()}."
        + (f" Next deadline: {next_due.isoformat()[:16]}Z." if next_due else " Flagged for HUMAN INTERVENTION.")
    )
    db.add(
        GrievanceStatusHistory(
            grievance_id=grv.id,
            from_status=prev_status,
            to_status=grv.status,
            actor_type=actor_type,
            actor_id=actor_user_id,
            reason_code=f"LADDER_{to_level}",
            reason_text=hist_note,
            metadata_json={
                "step_no": next_step_no,
                "trigger_type": trigger_type,
                "previous_due_at": prev_due.isoformat() if prev_due else None,
                "next_due_at": next_due.isoformat() if next_due else None,
                "evidence_count_preserved": ev_count,
                "flagged_human_intervention": is_final_human,
            },
            created_at=now,
        )
    )
    db.add(
        AuditEvent(
            actor_type=actor_type,
            actor_id=actor_user_id,
            action="ESCALATION_LADDER_STEP",
            entity_type="grievance",
            entity_id=str(grv.id),
            after_json={
                "public_reference": grv.public_reference,
                "step_no": next_step_no,
                "from_level": cur_level,
                "to_level": to_level,
                "to_owner": to_owner_name,
                "flagged_human_intervention": is_final_human,
            },
            reason=reason.strip(),
            correlation_id=correlation_id,
            outcome="ESCALATED",
        )
    )
    return True, step


def reopen_and_escalate_dispute(
    db: Session,
    *,
    public_ref: str,
    reason: str,
    trigger_ref: str | None,
    simulated_now: str | None,
    actor_user: User,
    actor_role: RoleCode,
    supervisor_hours: float = DEFAULT_SUPERVISOR_HOURS,
    senior_hours: float = DEFAULT_SENIOR_HOURS,
    correlation_id: str,
) -> dict[str, Any]:
    grv = _get_grievance(db, public_ref)
    if actor_role == RoleCode.CITIZEN and grv.citizen_user_id != actor_user.id:
        raise AppError(
            message="You do not have permission to dispute this grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    now = _parse_sim_clock(simulated_now)
    ref_token = (trigger_ref or f"dispute-{grv.status.value}").strip()
    trigger_key = f"{grv.id}:CITIZEN_DISPUTE:{ref_token}"

    existing = db.scalar(
        select(GrievanceEscalationStep).where(GrievanceEscalationStep.trigger_key == trigger_key)
    )
    if existing is not None:
        tl = get_escalation_timeline(db, public_ref=grv.public_reference, simulated_now=now.isoformat())
        return {
            "processed": False,
            "status": "ALREADY_PROCESSED_NO_OP",
            "message": f"Dispute trigger '{ref_token}' was already processed once. No duplicate escalation created.",
            **tl,
        }

    # Record CitizenDispute audit row when citizen files dispute
    db.add(
        CitizenDispute(
            grievance_id=grv.id,
            raised_by_user_id=actor_user.id,
            reason_text=reason.strip(),
        )
    )
    actor_t = ActorType.CITIZEN if actor_role == RoleCode.CITIZEN else (
        ActorType.DEVELOPER_MAIN_ADMIN if actor_role == RoleCode.DEVELOPER_MAIN_ADMIN
        else (ActorType.STATE_ADMIN if actor_role == RoleCode.STATE_ADMIN else ActorType.DISTRICT_MUNICIPAL_ADMIN)
    )
    created, step = _apply_escalation_step(
        db,
        grv=grv,
        trigger_type="CITIZEN_DISPUTE",
        trigger_key=trigger_key,
        reason=reason,
        now=now,
        actor_user_id=actor_user.id,
        actor_type=actor_t,
        supervisor_hours=supervisor_hours,
        senior_hours=senior_hours,
        correlation_id=correlation_id,
        reopen_case=True,
    )
    db.commit()
    tl = get_escalation_timeline(db, public_ref=grv.public_reference, simulated_now=now.isoformat())
    return {
        "processed": created,
        "status": "REOPENED_AND_ESCALATED" if created else "NO_FURTHER_TIER",
        "message": (
            f"Same case {grv.public_reference} reopened and escalated to {step.to_level} ({step.to_owner_name})."
            if (created and step)
            else "Case is already at the highest intervention tier."
        ),
        **tl,
    }


def tick_simulated_clock_for_sla(
    db: Session,
    *,
    public_ref: str,
    simulated_now: str,
    actor_user: User,
    actor_role: RoleCode,
    supervisor_hours: float = DEFAULT_SUPERVISOR_HOURS,
    senior_hours: float = DEFAULT_SENIOR_HOURS,
    correlation_id: str,
) -> dict[str, Any]:
    """Evaluate current deadline against `simulated_now`; escalate UP ONE LEVEL strictly once."""
    grv = _get_grievance(db, public_ref)
    now = _parse_sim_clock(simulated_now)
    cur_level, _owner_id, _owner_name, cur_due, _next_no = _current_ladder_state(db, grv)

    if cur_level == "HUMAN_INTERVENTION":
        tl = get_escalation_timeline(db, public_ref=grv.public_reference, simulated_now=now.isoformat())
        return {
            "processed": False,
            "status": "ALREADY_FLAGGED_HUMAN_INTERVENTION",
            "message": "Senior officer already missed the deadline; case is flagged for human intervention.",
            **tl,
        }

    if cur_due is None or now <= cur_due:
        tl = get_escalation_timeline(db, public_ref=grv.public_reference, simulated_now=now.isoformat())
        return {
            "processed": False,
            "status": "DEADLINE_NOT_MISSED",
            "message": f"Current deadline ({cur_due.isoformat() if cur_due else 'none'}) has not been missed at {now.isoformat()}.",
            **tl,
        }

    # Unique per (grievance, SLA_MISSED, current_level, deadline_iso) => processed STRICTLY ONCE!
    trigger_key = f"{grv.id}:SLA_MISSED:{cur_level}:{cur_due.isoformat()[:19]}"
    created, step = _apply_escalation_step(
        db,
        grv=grv,
        trigger_type="SLA_MISSED",
        trigger_key=trigger_key,
        reason=f"{cur_level} missed deadline ({cur_due.isoformat()[:16]}Z) at simulated clock {now.isoformat()[:16]}Z.",
        now=now,
        actor_user_id=actor_user.id,
        actor_type=ActorType.SYSTEM,
        supervisor_hours=supervisor_hours,
        senior_hours=senior_hours,
        correlation_id=correlation_id,
        reopen_case=False,
    )
    db.commit()
    tl = get_escalation_timeline(db, public_ref=grv.public_reference, simulated_now=now.isoformat())
    return {
        "processed": created,
        "status": (
            "FLAGGED_HUMAN_INTERVENTION"
            if (created and step and step.flagged_human_intervention)
            else ("ESCALATED_UP_ONE_LEVEL" if created else "ALREADY_PROCESSED_NO_OP")
        ),
        "message": (
            (
                f"Senior officer missed deadline — {grv.public_reference} flagged for HUMAN INTERVENTION."
                if (step and step.flagged_human_intervention)
                else f"Deadline missed — escalated {step.from_level} -> {step.to_level} ({step.to_owner_name})."
            )
            if (created and step)
            else "Missed-deadline trigger was already processed once."
        ),
        **tl,
    }


def get_escalation_timeline(
    db: Session,
    *,
    public_ref: str,
    simulated_now: str | None = None,
) -> dict[str, Any]:
    grv = _get_grievance(db, public_ref)
    now = _parse_sim_clock(simulated_now)
    orig_ts = ensure_utc(grv.submitted_at or grv.created_at)
    age_hours = round(max(0.0, (now - orig_ts).total_seconds() / 3600.0), 1) if orig_ts else 0.0  # type: ignore[operator]

    steps = db.scalars(
        select(GrievanceEscalationStep)
        .where(GrievanceEscalationStep.grievance_id == grv.id)
        .order_by(GrievanceEscalationStep.step_no.asc())
    ).all()
    cur_level, _owner_id, cur_owner_name, cur_due, _next_no = _current_ladder_state(db, grv)
    ev_count = _evidence_count(db, grv.id)
    flagged = any(s.flagged_human_intervention for s in steps)

    # Preserve initial + every intermediate deadline cleanly
    deadlines: list[dict[str, Any]] = []
    if steps and steps[0].previous_due_at:
        deadlines.append({"tier": steps[0].from_level, "due_at": ensure_utc(steps[0].previous_due_at).isoformat()})  # type: ignore[union-attr]
    for s in steps:
        if s.next_due_at:
            deadlines.append({"tier": s.to_level, "due_at": ensure_utc(s.next_due_at).isoformat()})  # type: ignore[union-attr]
    if not deadlines and cur_due:
        deadlines.append({"tier": cur_level, "due_at": cur_due.isoformat()})

    return {
        "public_reference": grv.public_reference,
        "case_status": grv.status.value,
        "original_submitted_at": orig_ts.isoformat() if orig_ts else None,
        "original_age_hours": age_hours,
        "original_age_days": round(age_hours / 24.0, 2),
        "evidence_count_preserved": ev_count,
        "current_level": cur_level,
        "current_owner_name": cur_owner_name,
        "current_due_at": cur_due.isoformat() if cur_due else None,
        "flagged_human_intervention": flagged,
        "previous_deadlines": deadlines,
        "total_escalations": len(steps),
        "steps": [
            {
                "step_no": s.step_no,
                "trigger_type": s.trigger_type,
                "from_level": s.from_level,
                "to_level": s.to_level,
                "from_owner_name": s.from_owner_name,
                "to_owner_name": s.to_owner_name,
                "reason": s.reason,
                "previous_due_at": ensure_utc(s.previous_due_at).isoformat() if s.previous_due_at else None,
                "next_due_at": ensure_utc(s.next_due_at).isoformat() if s.next_due_at else None,
                "evidence_count_snapshot": s.evidence_count_snapshot,
                "flagged_human_intervention": s.flagged_human_intervention,
                "triggered_at": ensure_utc(s.triggered_at).isoformat() if s.triggered_at else None,
            }
            for s in steps
        ],
    }
