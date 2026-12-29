"""Extension 05 (HackFusion 4.0): Silent Citizens & Poor Connectivity Service.

Handles:
1. Idempotent offline submission status lookup (prevents duplicate grievances on reconnect/retry)
2. Idempotent silent-citizen reminder sweep for:
   - Unanswered ClarificationRequests
   - Unconfirmed RESOLVED_PENDING_CITIZEN_CONFIRMATION cases
3. Urgent/sensitive case human-attention escalation
4. Non-negotiable invariant: SILENCE NEVER COUNTS AS AGREEMENT that a problem is fixed,
   and NEVER auto-closes a grievance.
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
    ActorType,
    GrievanceStatus,
    NotificationChannel,
    PriorityLevel,
)
from app.models.continuity import CitizenFollowUpReminder
from app.models.governance import AuditEvent, IdempotencyKey
from app.models.grievance import Grievance, GrievanceStatusHistory
from app.models.workflow import (
    ClarificationRequest,
    ClarificationResponse,
    Escalation,
    Notification,
)

TERMINAL_STATUSES: frozenset[GrievanceStatus] = frozenset(
    {GrievanceStatus.CLOSED, GrievanceStatus.REJECTED, GrievanceStatus.RESOLVED}
)


def _is_urgent_or_protected(grv: Grievance) -> bool:
    return bool(
        grv.sensitive
        or grv.identity_hiding
        or grv.priority in {PriorityLevel.HIGH, PriorityLevel.CRITICAL}
    )


def lookup_submission_by_idempotency_key(db: Session, raw_key: str) -> dict[str, Any]:
    """Allow a reconnecting client to check if an interrupted submission already committed."""
    key = raw_key.strip()
    if len(key) < 8:
        raise AppError(
            message="Invalid idempotency key.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    row = db.scalar(
        select(IdempotencyKey).where(
            IdempotencyKey.key == key,
            IdempotencyKey.endpoint == "POST /api/v1/grievances",
        )
    )
    if row is None:
        return {"found": False, "idempotency_key": key, "receipt": None}
    return {
        "found": True,
        "idempotency_key": key,
        "public_reference": (row.response_json or {}).get("public_reference"),
        "response_status": row.response_status,
        "receipt": row.response_json,
    }


def _create_reminder_and_optional_escalation(
    db: Session,
    *,
    grv: Grievance,
    clar_id: uuid.UUID | None,
    trigger_kind: str,
    stage: int,
    ref_token: str,
    reminder_message: str,
    escalate_for_human: bool,
    actor_user_id: uuid.UUID | None,
    correlation_id: str,
    now: datetime,
) -> tuple[bool, bool]:
    """Return (reminder_created, escalation_created), strictly idempotent per stage."""
    idem_key = f"{grv.id}:{trigger_kind}:{ref_token}:stage{stage}"
    existing = db.scalar(
        select(CitizenFollowUpReminder).where(CitizenFollowUpReminder.idempotency_key == idem_key)
    )
    if existing is not None:
        return False, False

    notif = Notification(
        user_id=grv.citizen_user_id,
        guest_contact_id=grv.guest_contact_id,
        grievance_id=grv.id,
        event_type=f"SILENT_CITIZEN_REMINDER_S{stage}",
        channel=NotificationChannel.IN_APP,
        payload_safe_json={
            "public_reference": grv.public_reference,
            "trigger_kind": trigger_kind,
            "reminder_stage": stage,
            "message": reminder_message[:280],
            "silence_treated_as_agreement": False,
        },
        status="PENDING",
        created_at=now,
    )
    db.add(notif)
    db.flush()

    esc_id: uuid.UUID | None = None
    esc_created = False
    if escalate_for_human:
        existing_esc = db.scalar(
            select(Escalation).where(
                Escalation.grievance_id == grv.id,
                Escalation.escalation_type == "SILENT_CITIZEN_URGENT_REVIEW",
                Escalation.status == "OPEN",
            )
        )
        if existing_esc is None:
            esc = Escalation(
                grievance_id=grv.id,
                escalation_type="SILENT_CITIZEN_URGENT_REVIEW",
                from_scope=f"{trigger_kind} (stage {stage})",
                to_scope="HUMAN_OFFICER_ATTENTION",
                trigger_rule="SILENT_CITIZEN_NO_AUTO_CLOSE",
                status="OPEN",
                detected_at=now,
            )
            db.add(esc)
            db.flush()
            esc_id = esc.id
            esc_created = True
        else:
            esc_id = existing_esc.id

    rem = CitizenFollowUpReminder(
        grievance_id=grv.id,
        clarification_request_id=clar_id,
        trigger_kind=trigger_kind,
        reminder_stage=stage,
        idempotency_key=idem_key,
        channel=NotificationChannel.IN_APP.value,
        notification_id=notif.id,
        escalation_id=esc_id,
        silence_treated_as_agreement=False,
        case_auto_closed=False,
        sent_at=now,
    )
    db.add(rem)

    # Record explicit timeline proof that silence NEVER counts as consent or auto-closes the case
    db.add(
        GrievanceStatusHistory(
            grievance_id=grv.id,
            from_status=grv.status,
            to_status=grv.status,
            actor_type=ActorType.SYSTEM,
            actor_id=actor_user_id,
            reason_code="SILENCE_NOT_CONSENT",
            reason_text=(
                f"Reminder #{stage} sent for {trigger_kind.replace('_', ' ').lower()}. "
                "Silence never counts as agreement that the problem is fixed; case remains open"
                + (" and flagged for urgent human review." if esc_id else ".")
            ),
            metadata_json={
                "trigger_kind": trigger_kind,
                "reminder_stage": stage,
                "silence_treated_as_agreement": False,
                "case_auto_closed": False,
            },
        )
    )
    db.add(
        AuditEvent(
            actor_type=ActorType.SYSTEM,
            actor_id=actor_user_id,
            action="SILENT_CITIZEN_REMINDER_SENT",
            entity_type="grievance",
            entity_id=str(grv.id),
            after_json={
                "public_reference": grv.public_reference,
                "trigger_kind": trigger_kind,
                "reminder_stage": stage,
                "escalated_for_human_attention": bool(esc_id),
                "silence_treated_as_agreement": False,
                "case_auto_closed": False,
            },
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    return True, esc_created


def run_silent_citizen_sweep(
    db: Session,
    *,
    reminder_after_hours: float = 24.0,
    escalate_after_hours: float = 48.0,
    actor_user_id: uuid.UUID | None = None,
    correlation_id: str = "silent-sweep",
) -> dict[str, Any]:
    """Idempotent sweep: remind silent citizens, flag urgent cases for human attention, NEVER auto-close."""
    now = datetime.now(UTC)
    rem_threshold = timedelta(hours=max(0.0, reminder_after_hours))
    esc_threshold = timedelta(hours=max(reminder_after_hours, escalate_after_hours))

    reminders_sent = 0
    urgent_escalations_created = 0
    checked_clarifications = 0
    checked_unconfirmed = 0

    # A. Unanswered ClarificationRequests
    open_clars = db.scalars(
        select(ClarificationRequest).where(ClarificationRequest.status == "OPEN")
    ).all()
    for clar in open_clars:
        resp_count = int(
            db.scalar(
                select(func.count(ClarificationResponse.id)).where(
                    ClarificationResponse.request_id == clar.id
                )
            )
            or 0
        )
        if resp_count > 0:
            continue
        grv = db.get(Grievance, clar.grievance_id)
        if grv is None or grv.status in TERMINAL_STATUSES:
            continue
        checked_clarifications += 1
        ref_ts = ensure_utc(clar.created_at) or now
        elapsed = now - ref_ts
        if elapsed < rem_threshold:
            continue

        urgent = _is_urgent_or_protected(grv)
        stage = 2 if elapsed >= esc_threshold else 1
        msg = (
            f"Reminder #{stage} for {grv.public_reference}: Please reply to our clarification "
            "question when you are able. Your grievance stays open while we wait."
        )
        r_ok, e_ok = _create_reminder_and_optional_escalation(
            db,
            grv=grv,
            clar_id=clar.id,
            trigger_kind="UNANSWERED_CLARIFICATION",
            stage=stage,
            ref_token=str(clar.id),
            reminder_message=msg,
            escalate_for_human=(stage >= 2 and urgent),
            actor_user_id=actor_user_id,
            correlation_id=correlation_id,
            now=now,
        )
        if r_ok:
            reminders_sent += 1
        if e_ok:
            urgent_escalations_created += 1

    # B. Unconfirmed RESOLVED_PENDING_CITIZEN_CONFIRMATION cases (NEVER auto-close!)
    pending_conf = db.scalars(
        select(Grievance).where(
            Grievance.status == GrievanceStatus.RESOLVED_PENDING_CITIZEN_CONFIRMATION
        )
    ).all()
    for grv in pending_conf:
        checked_unconfirmed += 1
        last_hist = db.scalar(
            select(GrievanceStatusHistory)
            .where(
                GrievanceStatusHistory.grievance_id == grv.id,
                GrievanceStatusHistory.to_status
                == GrievanceStatus.RESOLVED_PENDING_CITIZEN_CONFIRMATION,
            )
            .order_by(GrievanceStatusHistory.created_at.desc())
            .limit(1)
        )
        ref_ts = ensure_utc(last_hist.created_at if last_hist else grv.updated_at) or now
        elapsed = now - ref_ts
        if elapsed < rem_threshold:
            continue

        urgent = _is_urgent_or_protected(grv)
        stage = 2 if elapsed >= esc_threshold else 1
        msg = (
            f"Reminder #{stage} for {grv.public_reference}: Please confirm whether your issue is "
            "resolved or reopen it. No reply will NEVER be treated as agreement that it is fixed."
        )
        r_ok, e_ok = _create_reminder_and_optional_escalation(
            db,
            grv=grv,
            clar_id=None,
            trigger_kind="UNCONFIRMED_RESOLUTION",
            stage=stage,
            ref_token="pending-confirm",
            reminder_message=msg,
            escalate_for_human=(stage >= 2 or urgent),
            actor_user_id=actor_user_id,
            correlation_id=correlation_id,
            now=now,
        )
        if r_ok:
            reminders_sent += 1
        if e_ok:
            urgent_escalations_created += 1

    db.commit()
    return {
        "checked_clarifications": checked_clarifications,
        "checked_unconfirmed_resolutions": checked_unconfirmed,
        "reminders_sent": reminders_sent,
        "urgent_escalations_created": urgent_escalations_created,
        "auto_closed_count": 0,
        "silence_treated_as_agreement": False,
        "reminder_after_hours": reminder_after_hours,
        "escalate_after_hours": escalate_after_hours,
    }


def list_reminders(
    db: Session,
    *,
    public_ref: str | None = None,
    limit: int = 50,
) -> dict[str, Any]:
    stmt = select(CitizenFollowUpReminder).order_by(CitizenFollowUpReminder.sent_at.desc()).limit(limit)
    grv_obj: Grievance | None = None
    if public_ref:
        clean = re.sub(r"\s+", "", public_ref).upper()
        grv_obj = db.scalar(select(Grievance).where(Grievance.public_reference == clean))
        if grv_obj is None:
            raise AppError(
                message="Grievance not found.",
                error_code=ErrorCode.NOT_FOUND,
                status_code=404,
            )
        stmt = (
            select(CitizenFollowUpReminder)
            .where(CitizenFollowUpReminder.grievance_id == grv_obj.id)
            .order_by(CitizenFollowUpReminder.sent_at.desc())
            .limit(limit)
        )

    rows = db.scalars(stmt).all()
    items = []
    for r in rows:
        g = grv_obj if (grv_obj and grv_obj.id == r.grievance_id) else db.get(Grievance, r.grievance_id)
        items.append(
            {
                "id": str(r.id),
                "public_reference": g.public_reference if g else None,
                "case_status": g.status.value if g else None,
                "trigger_kind": r.trigger_kind,
                "reminder_stage": r.reminder_stage,
                "channel": r.channel,
                "escalation_id": str(r.escalation_id) if r.escalation_id else None,
                "silence_treated_as_agreement": False,
                "case_auto_closed": False,
                "sent_at": ensure_utc(r.sent_at).isoformat() if r.sent_at else None,
            }
        )
    return {
        "items": items,
        "total": len(items),
        "silence_policy": "Silence never counts as agreement that a problem is fixed.",
    }
