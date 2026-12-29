"""Phase 9 Operational Workflow Engine: state machine, rejection gate, SLA job & audit."""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc, generate_opaque_token, hmac_sha256_hex
from app.db.enums import (
    ActorType,
    AssignmentType,
    GrievanceStatus,
    NotificationChannel,
    RoleCode,
    SlaState,
)
from app.models.governance import AuditEvent
from app.models.grievance import (
    Assignment,
    Grievance,
    GrievanceStatusHistory,
    InternalNote,
    ResolutionRecord,
    SlaInstance,
)
from app.models.identity import Department, User
from app.models.workflow import ClarificationRequest, Escalation, Notification
from app.services.citizen_service import sanitize_public_ref

# Official allowed transitions (8 official statuses + 2 demo-profile-only statuses)
_OFFICIAL_TRANSITIONS: dict[GrievanceStatus, frozenset[GrievanceStatus]] = {
    GrievanceStatus.SUBMITTED: frozenset(
        {
            GrievanceStatus.UNDER_AI_ANALYSIS,
            GrievanceStatus.PENDING_OFFICER_REVIEW,
            GrievanceStatus.ASSIGNED,
            GrievanceStatus.CLOSED,
        }
    ),
    GrievanceStatus.UNDER_AI_ANALYSIS: frozenset(
        {GrievanceStatus.PENDING_OFFICER_REVIEW, GrievanceStatus.ASSIGNED}
    ),
    GrievanceStatus.PENDING_OFFICER_REVIEW: frozenset(
        {
            GrievanceStatus.ASSIGNED,
            GrievanceStatus.IN_PROGRESS,
            GrievanceStatus.REJECTED,
        }
    ),
    GrievanceStatus.ASSIGNED: frozenset(
        {
            GrievanceStatus.IN_PROGRESS,
            GrievanceStatus.PENDING_OFFICER_REVIEW,
            GrievanceStatus.RESOLVED,
            GrievanceStatus.REJECTED,
        }
    ),
    GrievanceStatus.IN_PROGRESS: frozenset(
        {
            GrievanceStatus.RESOLVED,
            GrievanceStatus.REJECTED,
            GrievanceStatus.PENDING_OFFICER_REVIEW,
        }
    ),
    GrievanceStatus.RESOLVED: frozenset({GrievanceStatus.CLOSED}),
    GrievanceStatus.REJECTED: frozenset({GrievanceStatus.CLOSED}),
    GrievanceStatus.CLOSED: frozenset(),
}


def _actor_for_role(role: RoleCode) -> ActorType:
    if role == RoleCode.DISTRICT_MUNICIPAL_ADMIN:
        return ActorType.DISTRICT_MUNICIPAL_ADMIN
    if role == RoleCode.STATE_ADMIN:
        return ActorType.STATE_ADMIN
    if role == RoleCode.DEVELOPER_MAIN_ADMIN:
        return ActorType.DEVELOPER_MAIN_ADMIN
    return ActorType.CITIZEN


def _get_grievance(db: Session, raw_ref: str) -> Grievance:
    ref = sanitize_public_ref(raw_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    return grv


def _assert_version(grv: Grievance, expected_version: int) -> None:
    if grv.version != expected_version:
        raise AppError(
            message="Concurrent update detected. Reload the latest grievance version.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )


def assign_grievance(
    db: Session,
    *,
    raw_ref: str,
    actor_user: User,
    actor_role: RoleCode,
    assignee_user_id: uuid.UUID,
    assignment_type_str: str,
    reason: str,
    expected_version: int,
    correlation_id: str,
) -> dict[str, Any]:
    grv = _get_grievance(db, raw_ref)
    _assert_version(grv, expected_version)
    clean_reason = reason.strip()
    if len(clean_reason) < 3:
        raise AppError(
            message="A reason is required for assignment or reassignment.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )

    assignee = db.get(User, assignee_user_id)
    if assignee is None:
        raise AppError(
            message="Assignee user not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )

    dept = db.get(Department, grv.department_id) if grv.department_id else None
    if dept is None:
        raise AppError(
            message="Grievance has no assigned department.",
            error_code=ErrorCode.POLICY_CONFLICT,
            status_code=409,
        )

    a_type = AssignmentType(assignment_type_str)
    now = datetime.now(UTC)
    if a_type == AssignmentType.PRIMARY:
        active_primaries = db.scalars(
            select(Assignment).where(
                Assignment.grievance_id == grv.id,
                Assignment.assignment_type == AssignmentType.PRIMARY,
                Assignment.active.is_(True),
            )
        ).all()
        for prev in active_primaries:
            prev.active = False
            prev.ended_at = now
        db.flush()

    asn = Assignment(
        grievance_id=grv.id,
        department_id=dept.id,
        assignee_user_id=assignee.id,
        assigned_by=actor_user.id,
        assignment_type=a_type,
        reason=clean_reason,
        started_at=now,
        active=True,
    )
    db.add(asn)

    if a_type == AssignmentType.PRIMARY and grv.status in {
        GrievanceStatus.SUBMITTED,
        GrievanceStatus.UNDER_AI_ANALYSIS,
        GrievanceStatus.PENDING_OFFICER_REVIEW,
    }:
        prev_status = grv.status
        grv.status = GrievanceStatus.ASSIGNED
        db.add(
            GrievanceStatusHistory(
                grievance_id=grv.id,
                from_status=prev_status,
                to_status=GrievanceStatus.ASSIGNED,
                actor_type=_actor_for_role(actor_role),
                actor_id=actor_user.id,
                reason_code="ASSIGNED_BY_ADMIN",
                reason_text=clean_reason,
            )
        )

    grv.version += 1
    db.add(
        AuditEvent(
            actor_type=_actor_for_role(actor_role),
            actor_id=actor_user.id,
            action=f"GRIEVANCE_{a_type.value}_ASSIGNED",
            entity_type="grievance",
            entity_id=str(grv.id),
            after_json={"assignee_user_id": str(assignee.id), "reason": clean_reason},
            reason=clean_reason,
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    from app.services.tool_dispatch_service import (
        dispatch_whatsapp_simulation,
        dispatch_workflow_webhook,
    )

    wo = dispatch_workflow_webhook(
        db,
        grv=grv,
        department=dept,
        action_type=f"MANUAL_{a_type.value}_ASSIGN",
        correlation_id=correlation_id,
        actor_type=_actor_for_role(actor_role),
    )
    dispatch_whatsapp_simulation(
        db,
        grv=grv,
        event_type="ASSIGNED_WA",
        message=(
            f"JanMitra update: {grv.public_reference} has been assigned to "
            f"{dept.name} ({assignee.display_name})."
        ),
    )
    db.commit()
    return {
        "assignment_id": str(asn.id),
        "public_reference": grv.public_reference,
        "status": grv.status.value,
        "version": grv.version,
        "assignment_type": a_type.value,
        "work_order": wo,
    }


def assert_ai_never_rejects_or_decides_liability(
    db: Session,
    *,
    actor_type: ActorType,
    action: str,
    entity_id: str,
    correlation_id: str,
) -> None:
    """Rule 01 hard invariant: AI_SYSTEM can NEVER reject, close, or determine legal liability."""
    forbidden = {"REJECT", "CLOSE", "RESOLVE", "LIABILITY_DETERMINATION"}
    if actor_type == ActorType.AI_SYSTEM and action.upper() in forbidden:
        db.add(
            AuditEvent(
                actor_type=ActorType.AI_SYSTEM,
                action="AI_ETHICS_ACTION_BLOCKED",
                entity_type="grievance",
                entity_id=entity_id,
                after_json={"blocked_action": action.upper()},
                reason=(
                    "Blocked by Safety & Ethics Directive Rule 01: AI cannot auto-reject, "
                    "determine legal liability, or close grievances."
                ),
                correlation_id=correlation_id,
                outcome="DENIED",
            )
        )
        db.commit()
        raise AppError(
            message=(
                "AI_SYSTEM cannot automatically reject a grievance, determine legal liability, "
                "or close a case. A human officer must decide."
            ),
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )


def apply_staff_action(
    db: Session,
    *,
    raw_ref: str,
    actor_user: User,
    actor_role: RoleCode,
    actor_permissions: list[str],
    action: str,
    reason: str,
    expected_version: int,
    require_verification: bool,
    correlation_id: str,
    actor_type_override: ActorType | None = None,
) -> dict[str, Any]:
    grv = _get_grievance(db, raw_ref)
    if actor_type_override is not None:
        assert_ai_never_rejects_or_decides_liability(
            db,
            actor_type=actor_type_override,
            action=action,
            entity_id=str(grv.id),
            correlation_id=correlation_id,
        )
    _assert_version(grv, expected_version)
    clean_reason = reason.strip()
    now = datetime.now(UTC)
    perms = set(actor_permissions)

    # Worker safeguard (v8.3): direct REJECT blocked unless grievance.reject.approve flag!
    if action == "REJECT" and "grievance.reject.approve" not in perms:
        raise AppError(
            message=(
                "Workers cannot directly reject a grievance. "
                "Submit a RECOMMEND_REJECTION for lead approval."
            ),
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )

    if action == "RECOMMEND_REJECTION":
        if len(clean_reason) < 5:
            raise AppError(
                message="Provide a clear reason for recommending rejection.",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        db.add(
            InternalNote(
                grievance_id=grv.id,
                author_user_id=actor_user.id,
                body=f"[REJECTION RECOMMENDATION] {clean_reason}",
            )
        )
        grv.version += 1
        db.add(
            AuditEvent(
                actor_type=_actor_for_role(actor_role),
                actor_id=actor_user.id,
                action="REJECTION_RECOMMENDED",
                entity_type="grievance",
                entity_id=str(grv.id),
                reason=clean_reason,
                correlation_id=correlation_id,
                outcome="SUCCESS",
            )
        )
        db.commit()
        return {
            "public_reference": grv.public_reference,
            "action": action,
            "status": grv.status.value,
            "version": grv.version,
        }

    target_map = {
        "START_REVIEW": GrievanceStatus.PENDING_OFFICER_REVIEW,
        "START_WORK": GrievanceStatus.IN_PROGRESS,
        "REJECT": GrievanceStatus.REJECTED,
        "RESOLVE": GrievanceStatus.RESOLVED,
        "CLOSE": GrievanceStatus.CLOSED,
    }

    if action == "REOPEN":
        if get_settings().app_profile != "hackfusion_demo":
            raise AppError(
                message="REOPEN is disabled in production profile.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )
        if grv.status not in {
            GrievanceStatus.RESOLVED,
            GrievanceStatus.CLOSED,
            GrievanceStatus.REJECTED,
        }:
            raise AppError(
                message=f"Cannot reopen a grievance in {grv.status.value} status.",
                error_code=ErrorCode.POLICY_CONFLICT,
                status_code=409,
            )
        target_status = GrievanceStatus.REOPENED
    else:
        target_status = target_map[action]
        allowed = _OFFICIAL_TRANSITIONS.get(grv.status, frozenset())
        if target_status not in allowed:
            raise AppError(
                message=f"Invalid transition from {grv.status.value} to {target_status.value}.",
                error_code=ErrorCode.POLICY_CONFLICT,
                status_code=409,
            )

    # CRITICAL POLICY INVARIANT (02 Gatekeeper): sensitive/identity-hiding cases can NEVER be
    # auto-closed or fast-closed without verified human resolution/lead sign-off.
    if target_status == GrievanceStatus.CLOSED and (grv.sensitive or grv.identity_hiding):
        can_close_sensitive = (
            actor_role in {RoleCode.STATE_ADMIN, RoleCode.DEVELOPER_MAIN_ADMIN}
            or "grievance.verify.completion" in perms
        )
        has_resolution_record = (
            db.scalar(
                select(ResolutionRecord).where(ResolutionRecord.grievance_id == grv.id).limit(1)
            )
            is not None
        )
        if (
            grv.status == GrievanceStatus.SUBMITTED
            or not can_close_sensitive
            or (grv.status == GrievanceStatus.RESOLVED and not has_resolution_record)
        ):
            db.add(
                AuditEvent(
                    actor_type=_actor_for_role(actor_role),
                    actor_id=actor_user.id,
                    action="SENSITIVE_AUTO_CLOSE_BLOCKED",
                    entity_type="grievance",
                    entity_id=str(grv.id),
                    before_json={"status": grv.status.value, "sensitive": grv.sensitive},
                    after_json={"attempted_status": target_status.value},
                    reason=clean_reason or "Blocked by Category Master Gatekeeper.",
                    correlation_id=correlation_id,
                    outcome="DENIED",
                )
            )
            db.commit()
            raise AppError(
                message=(
                    "Sensitive or identity-protected cases cannot be auto-closed or closed "
                    "without verified human review and resolution."
                ),
                error_code=ErrorCode.POLICY_CONFLICT,
                status_code=403,
            )

    if (
        target_status in {GrievanceStatus.REJECTED, GrievanceStatus.RESOLVED}
        and len(clean_reason) < 5
    ):
        raise AppError(
            message="Provide a summary/reason before resolving or rejecting.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )

    # Extension 03 completion gate: zero impact on single-dept grievances with no linked tasks.
    if target_status in {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED}:
        from app.services.task_coordination_service import assert_all_required_tasks_complete

        assert_all_required_tasks_complete(db, grv.id)

    prev_status = grv.status
    grv.status = target_status
    grv.version += 1

    if target_status == GrievanceStatus.RESOLVED:
        db.add(
            ResolutionRecord(
                grievance_id=grv.id,
                submitted_by=actor_user.id,
                resolution_summary=clean_reason,
                evidence_required=True,
                submitted_at=now,
                decision="PROPOSED" if require_verification else "VERIFIED",
                verified_by=None if require_verification else actor_user.id,
                verified_at=None if require_verification else now,
            )
        )
        # Mark active SLA MET when resolved
        active_sla = db.scalar(
            select(SlaInstance).where(
                SlaInstance.grievance_id == grv.id,
                SlaInstance.state == SlaState.ACTIVE,
            )
        )
        if active_sla:
            active_sla.state = SlaState.MET

    db.add(
        GrievanceStatusHistory(
            grievance_id=grv.id,
            from_status=prev_status,
            to_status=target_status,
            actor_type=_actor_for_role(actor_role),
            actor_id=actor_user.id,
            reason_code=action,
            reason_text=clean_reason or None,
        )
    )
    db.add(
        AuditEvent(
            actor_type=_actor_for_role(actor_role),
            actor_id=actor_user.id,
            action=f"GRIEVANCE_STATUS_{target_status.value}",
            entity_type="grievance",
            entity_id=str(grv.id),
            before_json={"status": prev_status.value},
            after_json={"status": target_status.value},
            reason=clean_reason or None,
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.add(
        Notification(
            user_id=grv.citizen_user_id,
            guest_contact_id=grv.guest_contact_id,
            grievance_id=grv.id,
            event_type=f"STATUS_{target_status.value}",
            channel=NotificationChannel.EMAIL,
            payload_safe_json={"public_reference": grv.public_reference},
            status="PENDING",
        )
    )
    # Simulated real-time WhatsApp channel update (zero PII)
    from app.services.tool_dispatch_service import (
        dispatch_whatsapp_simulation,
        dispatch_workflow_webhook,
    )

    dept_obj = db.get(Department, grv.department_id) if grv.department_id else None
    wo = dispatch_workflow_webhook(
        db,
        grv=grv,
        department=dept_obj,
        action_type=f"STATUS_{target_status.value}",
        correlation_id=correlation_id,
        actor_type=_actor_for_role(actor_role),
    )
    dispatch_whatsapp_simulation(
        db,
        grv=grv,
        event_type=f"STATUS_{target_status.value}_WA",
        message=(
            f"JanMitra update for {grv.public_reference}: "
            f"status is now {target_status.value.replace('_', ' ')}."
        ),
    )

    # Zero silent drops (04 Clustering): notify every sibling grievance linked in the same
    # root IncidentGroup without altering their individual Grievance ID, status, or SLA!
    from app.models.ai import IncidentGrievanceLink

    my_links = db.scalars(
        select(IncidentGrievanceLink).where(
            IncidentGrievanceLink.grievance_id == grv.id,
            IncidentGrievanceLink.active.is_(True),
        )
    ).all()
    if my_links:
        group_ids = [lnk.incident_group_id for lnk in my_links]
        sibling_links = db.scalars(
            select(IncidentGrievanceLink).where(
                IncidentGrievanceLink.incident_group_id.in_(group_ids),
                IncidentGrievanceLink.grievance_id != grv.id,
                IncidentGrievanceLink.active.is_(True),
            )
        ).all()
        notified_siblings: set[uuid.UUID] = set()
        for sl in sibling_links:
            if sl.grievance_id in notified_siblings:
                continue
            notified_siblings.add(sl.grievance_id)
            sib = db.get(Grievance, sl.grievance_id)
            if sib is not None:
                db.add(
                    Notification(
                        user_id=sib.citizen_user_id,
                        guest_contact_id=sib.guest_contact_id,
                        grievance_id=sib.id,
                        event_type="INCIDENT_SIBLING_UPDATED",
                        channel=NotificationChannel.EMAIL,
                        payload_safe_json={
                            "public_reference": sib.public_reference,
                            "related_status": target_status.value,
                            "note": "Related report in the same root incident received an update.",
                        },
                        status="PENDING",
                    )
                )
    db.commit()
    return {
        "public_reference": grv.public_reference,
        "from_status": prev_status.value,
        "status": target_status.value,
        "version": grv.version,
        "work_order": wo,
    }


def create_clarification_request(
    db: Session,
    *,
    raw_ref: str,
    actor_user: User,
    actor_role: RoleCode,
    question: str,
    correlation_id: str,
) -> dict[str, Any]:
    """Timeline event ONLY — NEVER pauses, resets, or extends SlaInstance!"""
    grv = _get_grievance(db, raw_ref)
    clean_q = question.strip()
    if len(clean_q) < 5:
        raise AppError(
            message="Clarification question must be at least 5 characters.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    settings = get_settings()
    raw_link_token = generate_opaque_token(24)
    clar = ClarificationRequest(
        grievance_id=grv.id,
        requested_by=actor_user.id,
        question=clean_q,
        secure_token_hash=hmac_sha256_hex(settings.app_secret_key, f"clar:{raw_link_token}"),
        status="OPEN",
    )
    db.add(clar)
    db.add(
        Notification(
            user_id=grv.citizen_user_id,
            guest_contact_id=grv.guest_contact_id,
            grievance_id=grv.id,
            event_type="CLARIFICATION_REQUESTED",
            channel=NotificationChannel.EMAIL,
            payload_safe_json={"public_reference": grv.public_reference},
            status="PENDING",
        )
    )
    db.add(
        AuditEvent(
            actor_type=_actor_for_role(actor_role),
            actor_id=actor_user.id,
            action="CLARIFICATION_REQUESTED",
            entity_type="grievance",
            entity_id=str(grv.id),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return {
        "id": str(clar.id),
        "public_reference": grv.public_reference,
        "status": clar.status,
        "guest_clarification_token": raw_link_token if grv.citizen_user_id is None else None,
    }


def add_internal_note(
    db: Session,
    *,
    raw_ref: str,
    actor_user: User,
    body: str,
) -> dict[str, Any]:
    grv = _get_grievance(db, raw_ref)
    clean_body = body.strip()
    if len(clean_body) < 2:
        raise AppError(
            message="Internal note cannot be empty.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    note = InternalNote(
        grievance_id=grv.id,
        author_user_id=actor_user.id,
        body=clean_body,
    )
    db.add(note)
    db.commit()
    return {"id": str(note.id), "public_reference": grv.public_reference}


def _notify_supervisors_email(
    db: Session,
    *,
    subject: str,
    body_text: str,
) -> None:
    """Best-effort supervisor email alert (skips synthetic .invalid demo contacts)."""
    from app.db.enums import AccountStatus
    from app.models.identity import Role, UserRoleAssignment
    from app.services.email_service import send_email

    roles = db.scalars(
        select(Role).where(
            Role.code.in_([RoleCode.STATE_ADMIN, RoleCode.DEVELOPER_MAIN_ADMIN])
        )
    ).all()
    if not roles:
        return
    role_ids = [r.id for r in roles]
    supervisors = db.scalars(
        select(User)
        .join(UserRoleAssignment, UserRoleAssignment.user_id == User.id)
        .where(
            UserRoleAssignment.role_id.in_(role_ids),
            UserRoleAssignment.status == "ACTIVE",
            User.account_status == AccountStatus.ACTIVE,
        )
        .limit(5)
    ).all()
    seen: set[str] = set()
    for sup in supervisors:
        email = (sup.email_normalized or "").strip().lower()
        if not email or email in seen or email.endswith(".invalid"):
            continue
        seen.add(email)
        try:
            send_email(
                to_email=email,
                subject=subject,
                body_text=body_text,
                template_kind="sla_preemptive_alert",
            )
        except Exception:
            pass


def run_idempotent_sla_escalations(db: Session, *, correlation_id: str) -> dict[str, Any]:
    """
    Idempotent proactive + overdue SLA escalation job:
    - PREDICTIVE_HIGH_RISK alert when latest priority_sla forecast is HIGH/CRITICAL or chronic
      recurrence (>=40% elapsed, or immediate for CRITICAL + chronic recurrence).
    - PRE_BREACH_75 warning at >=75% SLA window elapsed (before deadline).
    - SLA_BREACH escalation once overdue (never reassigns, changes status, or resets SLA).
    """
    from app.models.ai import AiAgentStep, AiRun

    now = datetime.now(UTC)
    active_slas = db.scalars(select(SlaInstance).where(SlaInstance.state == SlaState.ACTIVE)).all()

    breached_count = 0
    escalated_count = 0
    pre_breach_count = 0
    predictive_count = 0
    for sla in active_slas:
        started = ensure_utc(sla.started_at)
        due = ensure_utc(sla.resolution_due_at)
        if due is None:
            continue

        if due >= now:
            elapsed_ratio = 0.0
            if started is not None and due > started:
                total_sec = (due - started).total_seconds()
                elapsed_sec = (now - started).total_seconds()
                elapsed_ratio = (elapsed_sec / total_sec) if total_sec > 0 else 0.0

            # Proactive predictive risk / chronic recurrence alert BEFORE 75% deadline!
            latest_run = db.scalar(
                select(AiRun)
                .where(AiRun.grievance_id == sla.grievance_id)
                .order_by(AiRun.started_at.desc())
                .limit(1)
            )
            forecast_blob: dict[str, Any] = {}
            if latest_run is not None:
                ps_step = db.scalar(
                    select(AiAgentStep).where(
                        AiAgentStep.ai_run_id == latest_run.id,
                        AiAgentStep.step_name == "priority_sla",
                    )
                )
                if ps_step and isinstance(ps_step.output_json, dict):
                    forecast_blob = ps_step.output_json.get("data") or {}

            risk_level = str(forecast_blob.get("breach_risk_forecast") or "").upper()
            is_chronic = bool(forecast_blob.get("chronic_recurrence_detected", False))
            should_predict_alert = (
                (risk_level == "CRITICAL" and is_chronic)
                or (elapsed_ratio >= 0.40 and (risk_level in {"HIGH", "CRITICAL"} or is_chronic))
            )
            if should_predict_alert:
                existing_pred = db.scalar(
                    select(Escalation).where(
                        Escalation.grievance_id == sla.grievance_id,
                        Escalation.escalation_type == "PREDICTIVE_HIGH_RISK",
                    )
                )
                if existing_pred is None:
                    db.add(
                        Escalation(
                            grievance_id=sla.grievance_id,
                            escalation_type="PREDICTIVE_HIGH_RISK",
                            from_scope="AI_FORECAST",
                            to_scope="DISTRICT_LEAD",
                            trigger_rule=(
                                "SLA-PREDICTIVE-CHRONIC-RISK"
                                if is_chronic
                                else "SLA-PREDICTIVE-HIGH-BREACH-RISK"
                            ),
                            status="OPEN",
                            detected_at=now,
                        )
                    )
                    db.add(
                        Notification(
                            grievance_id=sla.grievance_id,
                            event_type="SLA_PREDICTIVE_RISK_ALERT",
                            channel=NotificationChannel.IN_APP,
                            payload_safe_json={
                                "breach_risk_forecast": risk_level or "HIGH",
                                "chronic_recurrence": is_chronic,
                                "elapsed_percent": round(elapsed_ratio * 100, 1),
                                "resolution_due_at": due.isoformat(),
                            },
                            status="PENDING",
                        )
                    )
                    db.add(
                        AuditEvent(
                            actor_type=ActorType.AI_SYSTEM,
                            action="SLA_PREDICTIVE_ALERT_RAISED",
                            entity_type="grievance",
                            entity_id=str(sla.grievance_id),
                            correlation_id=correlation_id,
                            outcome="SUCCESS",
                        )
                    )
                    predictive_count += 1
                    grv_obj = db.get(Grievance, sla.grievance_id)
                    if grv_obj is not None:
                        from app.services.tool_dispatch_service import dispatch_workflow_webhook

                        dept_p = (
                            db.get(Department, grv_obj.department_id)
                            if grv_obj.department_id
                            else None
                        )
                        dispatch_workflow_webhook(
                            db,
                            grv=grv_obj,
                            department=dept_p,
                            action_type="SLA_PREDICTIVE_ESCALATION",
                            correlation_id=correlation_id,
                            actor_type=ActorType.AI_SYSTEM,
                        )
                        _notify_supervisors_email(
                            db,
                            subject=f"JanMitra Predictive SLA Alert — {grv_obj.public_reference}",
                            body_text=(
                                f"Proactive delay/recurrence alert raised BEFORE breach:\n"
                                f"Grievance: {grv_obj.public_reference}\n"
                                f"Risk: {risk_level or 'HIGH'} | Chronic: {is_chronic}\n"
                                f"Due: {due.isoformat()[:10]}\n"
                            ),
                        )

            # Proactive 75% pre-breach check (never modifies SLA state!)
            if elapsed_ratio >= 0.75:
                existing_warn = db.scalar(
                    select(Escalation).where(
                        Escalation.grievance_id == sla.grievance_id,
                        Escalation.escalation_type == "PRE_BREACH_75",
                    )
                )
                if existing_warn is None:
                    db.add(
                        Escalation(
                            grievance_id=sla.grievance_id,
                            escalation_type="PRE_BREACH_75",
                            from_scope="LOCAL_ASSIGNEE",
                            to_scope="DISTRICT_LEAD",
                            trigger_rule="SLA-75PCT-PRE-BREACH-WARNING",
                            status="OPEN",
                            detected_at=now,
                        )
                    )
                    db.add(
                        Notification(
                            grievance_id=sla.grievance_id,
                            event_type="SLA_PRE_BREACH_WARNING",
                            channel=NotificationChannel.IN_APP,
                            payload_safe_json={
                                "elapsed_percent": round(elapsed_ratio * 100, 1),
                                "resolution_due_at": due.isoformat(),
                            },
                            status="PENDING",
                        )
                    )
                    db.add(
                        AuditEvent(
                            actor_type=ActorType.SYSTEM,
                            action="SLA_PRE_BREACH_WARNED",
                            entity_type="grievance",
                            entity_id=str(sla.grievance_id),
                            correlation_id=correlation_id,
                            outcome="SUCCESS",
                        )
                    )
                    pre_breach_count += 1
                    grv_obj = db.get(Grievance, sla.grievance_id)
                    if grv_obj is not None:
                        from app.services.tool_dispatch_service import dispatch_workflow_webhook

                        dept_w = (
                            db.get(Department, grv_obj.department_id)
                            if grv_obj.department_id
                            else None
                        )
                        dispatch_workflow_webhook(
                            db,
                            grv=grv_obj,
                            department=dept_w,
                            action_type="SLA_PRE_BREACH_75",
                            correlation_id=correlation_id,
                            actor_type=ActorType.SYSTEM,
                        )
                        _notify_supervisors_email(
                            db,
                            subject=f"JanMitra 75% SLA Warning — {grv_obj.public_reference}",
                            body_text=(
                                f"SLA is {round(elapsed_ratio * 100, 1)}% elapsed:\n"
                                f"Grievance: {grv_obj.public_reference}\n"
                                f"Due: {due.isoformat()[:10]}\n"
                            ),
                        )
            continue

        sla.state = SlaState.BREACHED
        sla.breached_at = now
        breached_count += 1

        existing = db.scalar(
            select(Escalation).where(
                Escalation.grievance_id == sla.grievance_id,
                Escalation.escalation_type == "SLA_BREACH",
            )
        )
        if existing is None:
            db.add(
                Escalation(
                    grievance_id=sla.grievance_id,
                    escalation_type="SLA_BREACH",
                    from_scope="LOCAL_ASSIGNEE",
                    to_scope="STATE_OVERSIGHT",
                    trigger_rule="SLA-OVERDUE-AUTO-ESCALATE",
                    status="OPEN",
                    detected_at=now,
                )
            )
            db.add(
                Notification(
                    grievance_id=sla.grievance_id,
                    event_type="SLA_BREACH_ESCALATED",
                    channel=NotificationChannel.IN_APP,
                    payload_safe_json={"resolution_due_at": due.isoformat()},
                    status="PENDING",
                )
            )
            db.add(
                AuditEvent(
                    actor_type=ActorType.SYSTEM,
                    action="SLA_BREACH_ESCALATED",
                    entity_type="grievance",
                    entity_id=str(sla.grievance_id),
                    correlation_id=correlation_id,
                    outcome="SUCCESS",
                )
            )
            grv_b = db.get(Grievance, sla.grievance_id)
            if grv_b is not None:
                from app.services.tool_dispatch_service import dispatch_workflow_webhook

                dept_b = (
                    db.get(Department, grv_b.department_id) if grv_b.department_id else None
                )
                dispatch_workflow_webhook(
                    db,
                    grv=grv_b,
                    department=dept_b,
                    action_type="SLA_BREACH_ESCALATION",
                    correlation_id=correlation_id,
                    actor_type=ActorType.SYSTEM,
                )
            escalated_count += 1

    db.commit()
    return {
        "breached_marked": breached_count,
        "escalations_created": escalated_count,
        "pre_breach_warnings": pre_breach_count,
        "predictive_risk_alerts": predictive_count,
    }


def compute_bottleneck_insights(db: Session) -> dict[str, Any]:
    """Compare 800-row Mock Grievance History against configured SLAs + live queue."""
    from app.models.ai import AiAgentStep, AiRun
    from app.models.reference import Category, CategoryPolicyVersion, DemoHistoricalGrievance

    now = datetime.now(UTC)
    open_statuses = {
        GrievanceStatus.SUBMITTED,
        GrievanceStatus.UNDER_AI_ANALYSIS,
        GrievanceStatus.PENDING_OFFICER_REVIEW,
        GrievanceStatus.ASSIGNED,
        GrievanceStatus.IN_PROGRESS,
        GrievanceStatus.REOPENED,
    }

    depts = {d.id: d for d in db.scalars(select(Department)).all()}
    cats = {c.id: c for c in db.scalars(select(Category)).all()}
    pols_by_cat: dict[uuid.UUID, CategoryPolicyVersion] = {}
    for pol in db.scalars(
        select(CategoryPolicyVersion).where(CategoryPolicyVersion.effective_to.is_(None))
    ).all():
        pols_by_cat.setdefault(pol.category_id, pol)

    dept_cfg_slas: dict[uuid.UUID, list[int]] = {}
    for c in cats.values():
        p = pols_by_cat.get(c.id)
        if p is not None:
            dept_cfg_slas.setdefault(c.responsible_department_id, []).append(int(p.sla_days))

    hist_rows = db.scalars(select(DemoHistoricalGrievance)).all()
    hist_by_dept: dict[uuid.UUID, dict[str, Any]] = {}
    hotspot_counts: dict[tuple[str, str], dict[str, Any]] = {}
    for hr in hist_rows:
        bucket = hist_by_dept.setdefault(
            hr.department_id,
            {"cases": 0, "resolved": 0, "breached": 0, "days_sum": 0},
        )
        bucket["cases"] += 1
        if hr.resolution_date and hr.submission_date:
            dd = (hr.resolution_date - hr.submission_date).days
            if dd >= 0:
                bucket["resolved"] += 1
                bucket["days_sum"] += dd
                if dd > int(hr.sla_days or 7):
                    bucket["breached"] += 1
        cat_obj = cats.get(hr.category_id)
        cat_name = cat_obj.category_name if cat_obj else "General"
        key = (hr.broad_location_taluka.strip() or "Nanded", cat_name)
        hs = hotspot_counts.setdefault(
            key, {"taluka": key[0], "category_name": key[1], "historical_cases": 0, "live_30d": 0}
        )
        hs["historical_cases"] += 1

    live_grvs = db.scalars(select(Grievance)).all()
    live_open_by_dept: dict[uuid.UUID, int] = {}
    cutoff_30d = now - timedelta(days=30)
    from app.models.identity import Jurisdiction

    jurs = {j.id: j.name for j in db.scalars(select(Jurisdiction)).all()}
    for g in live_grvs:
        if g.department_id and g.status in open_statuses:
            live_open_by_dept[g.department_id] = live_open_by_dept.get(g.department_id, 0) + 1
        if g.submitted_at and (ensure_utc(g.submitted_at) or now) >= cutoff_30d:
            taluka_name = jurs.get(g.jurisdiction_id, "Nanded") if g.jurisdiction_id else "Nanded"
            cat_obj = cats.get(g.category_id) if g.category_id else None
            cat_name = cat_obj.category_name if cat_obj else "General"
            key = (taluka_name, cat_name)
            hs = hotspot_counts.setdefault(
                key,
                {
                    "taluka": key[0],
                    "category_name": key[1],
                    "historical_cases": 0,
                    "live_30d": 0,
                },
            )
            hs["live_30d"] += 1

    active_slas = db.scalars(select(SlaInstance).where(SlaInstance.state == SlaState.ACTIVE)).all()
    overdue_by_dept: dict[uuid.UUID, int] = {}
    at_risk_tickets: list[dict[str, Any]] = []
    for sla in active_slas:
        grv = db.get(Grievance, sla.grievance_id)
        if grv is None:
            continue
        started = ensure_utc(sla.started_at)
        due = ensure_utc(sla.resolution_due_at)
        elapsed_pct = 0.0
        if started and due and due > started:
            elapsed_pct = round(
                max(0.0, (now - started).total_seconds() / (due - started).total_seconds() * 100),
                1,
            )
        if due and due < now and grv.department_id:
            overdue_by_dept[grv.department_id] = overdue_by_dept.get(grv.department_id, 0) + 1

        latest_run = db.scalar(
            select(AiRun)
            .where(AiRun.grievance_id == grv.id)
            .order_by(AiRun.started_at.desc())
            .limit(1)
        )
        risk_level = "LOW"
        is_chronic = False
        if latest_run is not None:
            ps_step = db.scalar(
                select(AiAgentStep).where(
                    AiAgentStep.ai_run_id == latest_run.id,
                    AiAgentStep.step_name == "priority_sla",
                )
            )
            if ps_step and isinstance(ps_step.output_json, dict):
                f_blob = ps_step.output_json.get("data") or {}
                risk_level = str(f_blob.get("breach_risk_forecast") or "LOW")
                is_chronic = bool(f_blob.get("chronic_recurrence_detected", False))

        if elapsed_pct >= 50.0 or risk_level in {"HIGH", "CRITICAL"} or is_chronic:
            dept_obj = depts.get(grv.department_id) if grv.department_id else None
            at_risk_tickets.append(
                {
                    "public_reference": grv.public_reference,
                    "title": grv.title,
                    "department_name": dept_obj.name if dept_obj else "Assigned Department",
                    "elapsed_percent": elapsed_pct,
                    "breach_risk": risk_level,
                    "chronic_recurrence": is_chronic,
                    "resolution_due_at": due.isoformat() if due else None,
                }
            )

    departments_out: list[dict[str, Any]] = []
    for dept_id, dept in depts.items():
        h = hist_by_dept.get(dept_id, {"cases": 0, "resolved": 0, "breached": 0, "days_sum": 0})
        cfg_list = dept_cfg_slas.get(dept_id, [7])
        cfg_avg = round(sum(cfg_list) / len(cfg_list), 1)
        hist_avg = round(h["days_sum"] / h["resolved"], 1) if h["resolved"] > 0 else None
        hist_breach = round(h["breached"] / h["resolved"], 3) if h["resolved"] > 0 else 0.0
        live_open = live_open_by_dept.get(dept_id, 0)
        overdue_now = overdue_by_dept.get(dept_id, 0)
        if overdue_now >= 1 or hist_breach >= 0.35 or (hist_avg and hist_avg > cfg_avg):
            level = "HIGH"
        elif hist_breach >= 0.15 or live_open >= 5:
            level = "MEDIUM"
        else:
            level = "LOW"
        departments_out.append(
            {
                "department_id": dept.source_department_id,
                "department_name": dept.name,
                "configured_sla_days": cfg_avg,
                "history_avg_days": hist_avg,
                "historical_breach_rate": hist_breach,
                "history_cases": h["cases"],
                "live_open_count": live_open,
                "active_overdue_count": overdue_now,
                "bottleneck_level": level,
            }
        )

    departments_out.sort(
        key=lambda d: (
            d["active_overdue_count"],
            d["historical_breach_rate"],
            d["live_open_count"],
        ),
        reverse=True,
    )
    hotspots = sorted(
        hotspot_counts.values(),
        key=lambda x: (x["live_30d"] * 3 + x["historical_cases"]),
        reverse=True,
    )[:6]
    at_risk_tickets.sort(
        key=lambda t: (t["elapsed_percent"], t["chronic_recurrence"]),
        reverse=True,
    )

    return {
        "departments": departments_out,
        "recurrence_hotspots": hotspots,
        "at_risk_tickets": at_risk_tickets[:15],
        "summary": {
            "total_history_analyzed": len(hist_rows),
            "high_bottleneck_departments": sum(
                1 for d in departments_out if d["bottleneck_level"] == "HIGH"
            ),
            "at_risk_ticket_count": len(at_risk_tickets),
        },
    }
