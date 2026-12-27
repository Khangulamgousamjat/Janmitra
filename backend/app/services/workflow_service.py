"""Phase 9 Operational Workflow Engine: state machine, rejection gate, SLA job & audit."""

import uuid
from datetime import UTC, datetime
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
    db.commit()
    return {
        "assignment_id": str(asn.id),
        "public_reference": grv.public_reference,
        "status": grv.status.value,
        "version": grv.version,
        "assignment_type": a_type.value,
    }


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
) -> dict[str, Any]:
    grv = _get_grievance(db, raw_ref)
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


def run_idempotent_sla_escalations(db: Session, *, correlation_id: str) -> dict[str, Any]:
    """
    Idempotent proactive + overdue SLA escalation job:
    - At >=75% SLA window elapsed (before deadline): emits at most ONE PRE_BREACH_75 warning
      escalation + Notification outbox record.
    - Once overdue: marks ACTIVE SLA as BREACHED & inserts at most ONE SLA_BREACH escalation
      + Notification outbox record without reassigning, changing official status, or resetting SLA!
    """
    now = datetime.now(UTC)
    active_slas = db.scalars(select(SlaInstance).where(SlaInstance.state == SlaState.ACTIVE)).all()

    breached_count = 0
    escalated_count = 0
    pre_breach_count = 0
    for sla in active_slas:
        started = ensure_utc(sla.started_at)
        due = ensure_utc(sla.resolution_due_at)
        if due is None:
            continue

        if due >= now:
            # Proactive 75% pre-breach check (never modifies SLA state!)
            if started is not None and due > started:
                total_sec = (due - started).total_seconds()
                elapsed_sec = (now - started).total_seconds()
                if total_sec > 0 and (elapsed_sec / total_sec) >= 0.75:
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
                                    "elapsed_percent": round((elapsed_sec / total_sec) * 100, 1),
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
            escalated_count += 1

    db.commit()
    return {
        "breached_marked": breached_count,
        "escalations_created": escalated_count,
        "pre_breach_warnings": pre_breach_count,
    }
