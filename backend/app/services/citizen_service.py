"""Phase 7A domain logic: public tracking, dashboard, 30-min edit/withdraw, replies & exports."""

import re
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.core.security import constant_time_equals, ensure_utc, hmac_sha256_hex
from app.db.enums import (
    ActorType,
    DisputeStatus,
    GrievanceStatus,
    SubmissionMode,
)
from app.models.governance import AuditEvent
from app.models.grievance import (
    CitizenDispute,
    CitizenFeedback,
    Grievance,
    GrievanceRevision,
    GrievanceStatusHistory,
    GuestContact,
    SlaInstance,
)
from app.models.identity import Department, User
from app.models.reference import Category
from app.models.workflow import ClarificationRequest, ClarificationResponse, EvidenceFile


def sanitize_public_ref(raw: str) -> str:
    return re.sub(r"\s+", "", raw).upper()


def _get_grievance_by_ref(db: Session, raw_ref: str) -> Grievance:
    ref = sanitize_public_ref(raw_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="No grievance found for that Grievance ID.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    return grv


def _assert_citizen_owner(grv: Grievance, user: User) -> None:
    if grv.citizen_user_id != user.id:
        raise AppError(
            message="You do not have permission to access this grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )


def _can_edit_now(grv: Grievance, now: datetime) -> bool:
    if grv.submission_mode != SubmissionMode.REGISTERED_CITIZEN:
        return False
    if grv.status != GrievanceStatus.SUBMITTED or grv.withdrawn_at is not None:
        return False
    if grv.edit_window_expires_at is None:
        return False
    return ensure_utc(grv.edit_window_expires_at) > now  # type: ignore[operator]


def get_public_status(db: Session, raw_ref: str) -> dict[str, Any]:
    """
    Strictly public-safe allowlisted payload (CIT-10):
    NO phone, email, address, GPS, Guest contact, officer identity, internal notes, or media URLs!
    """
    grv = _get_grievance_by_ref(db, raw_ref)
    dept = db.get(Department, grv.department_id) if grv.department_id else None
    cat = db.get(Category, grv.category_id) if grv.category_id else None
    sla = db.scalar(
        select(SlaInstance)
        .where(SlaInstance.grievance_id == grv.id)
        .order_by(SlaInstance.started_at.desc())
        .limit(1)
    )
    history = db.scalars(
        select(GrievanceStatusHistory)
        .where(GrievanceStatusHistory.grievance_id == grv.id)
        .order_by(GrievanceStatusHistory.created_at.asc())
    ).all()

    # Phase 9 note: filter out internal staff-only reason_text before showing to citizens
    return {
        "public_reference": grv.public_reference,
        "status": grv.status.value,
        "department_name": dept.name if dept else "Assigned Department",
        "category_name": cat.category_name if cat else "General Civic Issue",
        "submitted_at": ensure_utc(grv.submitted_at).isoformat() if grv.submitted_at else None,
        "resolution_due_at": (ensure_utc(sla.resolution_due_at).isoformat() if sla else None),
        "timeline": [
            {
                "status": h.to_status.value,
                "created_at": ensure_utc(h.created_at).isoformat(),  # type: ignore[union-attr]
                "note": (
                    "Withdrawn by filer"
                    if h.reason_code == "WITHDRAWN_BY_CITIZEN"
                    else f"Status updated to {h.to_status.value.replace('_', ' ').title()}"
                ),
            }
            for h in history
        ],
    }


def list_citizen_grievances(
    db: Session,
    *,
    user: User,
    status_filter: str | None = None,
    search: str | None = None,
    page: int = 1,
    page_size: int = 10,
) -> dict[str, Any]:
    base_rows = db.scalars(
        select(Grievance)
        .where(Grievance.citizen_user_id == user.id)
        .order_by(Grievance.submitted_at.desc())
    ).all()

    summary = {
        "total": len(base_rows),
        "pending": sum(
            1
            for r in base_rows
            if r.status
            in {
                GrievanceStatus.SUBMITTED,
                GrievanceStatus.UNDER_AI_ANALYSIS,
                GrievanceStatus.PENDING_OFFICER_REVIEW,
                GrievanceStatus.ASSIGNED,
            }
        ),
        "in_progress": sum(1 for r in base_rows if r.status == GrievanceStatus.IN_PROGRESS),
        "resolved": sum(
            1 for r in base_rows if r.status in {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED}
        ),
        "rejected": sum(1 for r in base_rows if r.status == GrievanceStatus.REJECTED),
    }

    filtered = base_rows
    if status_filter:
        sf = status_filter.strip().upper()
        filtered = [r for r in filtered if r.status.value == sf]
    if search:
        needle = search.strip().lower()
        filtered = [
            r for r in filtered if needle in r.public_reference.lower() or needle in r.title.lower()
        ]

    start = max(0, (page - 1) * page_size)
    page_rows = filtered[start : start + page_size]

    items: list[dict[str, Any]] = []
    for r in page_rows:
        dept = db.get(Department, r.department_id) if r.department_id else None
        sla = db.scalar(
            select(SlaInstance)
            .where(SlaInstance.grievance_id == r.id)
            .order_by(SlaInstance.started_at.desc())
            .limit(1)
        )
        items.append(
            {
                "public_reference": r.public_reference,
                "title": r.title,
                "status": r.status.value,
                "priority": r.priority.value,
                "department_name": dept.name if dept else "Assigned Department",
                "submitted_at": ensure_utc(r.submitted_at).isoformat() if r.submitted_at else None,
                "resolution_due_at": ensure_utc(sla.resolution_due_at).isoformat() if sla else None,
            }
        )

    return {
        "summary": summary,
        "items": items,
        "total": len(filtered),
        "page": page,
        "page_size": page_size,
    }


def get_citizen_grievance_detail(db: Session, *, user: User, raw_ref: str) -> dict[str, Any]:
    grv = _get_grievance_by_ref(db, raw_ref)
    _assert_citizen_owner(grv, user)
    now = datetime.now(UTC)
    dept = db.get(Department, grv.department_id) if grv.department_id else None
    cat = db.get(Category, grv.category_id) if grv.category_id else None
    sla = db.scalar(
        select(SlaInstance)
        .where(SlaInstance.grievance_id == grv.id)
        .order_by(SlaInstance.started_at.desc())
        .limit(1)
    )
    uploads = db.scalars(
        select(EvidenceFile).where(
            EvidenceFile.grievance_id == grv.id,
            EvidenceFile.deleted_at.is_(None),
        )
    ).all()
    history = db.scalars(
        select(GrievanceStatusHistory)
        .where(GrievanceStatusHistory.grievance_id == grv.id)
        .order_by(GrievanceStatusHistory.created_at.asc())
    ).all()
    clarifications = db.scalars(
        select(ClarificationRequest)
        .where(ClarificationRequest.grievance_id == grv.id)
        .order_by(ClarificationRequest.created_at.asc())
    ).all()
    clar_payload = []
    for c in clarifications:
        responses = db.scalars(
            select(ClarificationResponse)
            .where(ClarificationResponse.request_id == c.id)
            .order_by(ClarificationResponse.submitted_at.asc())
        ).all()
        clar_payload.append(
            {
                "id": str(c.id),
                "question": c.question,
                "status": c.status,
                "created_at": ensure_utc(c.created_at).isoformat(),  # type: ignore[union-attr]
                "responses": [
                    {
                        "id": str(resp.id),
                        "response_text": resp.response_text,
                        "submitted_at": ensure_utc(resp.submitted_at).isoformat(),  # type: ignore[union-attr]
                    }
                    for resp in responses
                ],
            }
        )
    feedback = db.scalar(select(CitizenFeedback).where(CitizenFeedback.grievance_id == grv.id))

    # Phase 9 note: filter out internal staff-only reason_text before showing to citizens
    return {
        "public_reference": grv.public_reference,
        "title": grv.title,
        "description": grv.description_original,
        "language": grv.description_language,
        "status": grv.status.value,
        "priority": grv.priority.value,
        "department_name": dept.name if dept else "Assigned Department",
        "category_name": cat.category_name if cat else "General Civic Issue",
        "submitted_at": ensure_utc(grv.submitted_at).isoformat() if grv.submitted_at else None,
        "resolution_due_at": ensure_utc(sla.resolution_due_at).isoformat() if sla else None,
        "version": grv.version,
        "can_edit_or_withdraw": _can_edit_now(grv, now),
        "edit_window_expires_at": (
            ensure_utc(grv.edit_window_expires_at).isoformat()
            if grv.edit_window_expires_at
            else None
        ),
        "evidence": [
            {
                "id": str(u.id),
                "original_filename": u.original_filename,
                "file_kind": u.file_kind.value,
                "size_bytes": u.size_bytes,
                "scan_status": u.scan_status.value,
            }
            for u in uploads
        ],
        "timeline": [
            {
                "status": h.to_status.value,
                "created_at": ensure_utc(h.created_at).isoformat(),  # type: ignore[union-attr]
                "note": h.reason_text or h.to_status.value,
            }
            for h in history
        ],
        "clarifications": clar_payload,
        "feedback": (
            {"rating": feedback.rating, "comment": feedback.comment} if feedback else None
        ),
        "app_profile": get_settings().app_profile,
    }


def edit_citizen_grievance(
    db: Session,
    *,
    user: User,
    raw_ref: str,
    title: str | None,
    description: str | None,
    expected_version: int,
    correlation_id: str,
) -> dict[str, Any]:
    grv = _get_grievance_by_ref(db, raw_ref)
    _assert_citizen_owner(grv, user)
    now = datetime.now(UTC)

    if not _can_edit_now(grv, now):
        raise AppError(
            message=(
                "The 30-minute edit window has expired or this grievance can no longer be edited."
            ),
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    if grv.version != expected_version:
        raise AppError(
            message=(
                "This grievance was updated elsewhere. Reload the latest version before saving."
            ),
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )

    before = {"title": grv.title, "description": grv.description_original}
    if title is not None:
        clean_title = title.strip()
        if len(clean_title) < 4:
            raise AppError(
                message="Title must be at least 4 characters long.",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        grv.title = clean_title
    if description is not None:
        clean_desc = description.strip()
        if len(clean_desc) < 10:
            raise AppError(
                message="Description must be at least 10 characters long.",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        grv.description_original = clean_desc
    grv.version += 1
    after = {"title": grv.title, "description": grv.description_original}

    db.add(
        GrievanceRevision(
            grievance_id=grv.id,
            edited_by=user.id,
            before_json=before,
            after_json=after,
            edited_at=now,
        )
    )
    db.add(
        AuditEvent(
            actor_type=ActorType.CITIZEN,
            actor_id=user.id,
            action="GRIEVANCE_EDITED_IN_WINDOW",
            entity_type="grievance",
            entity_id=str(grv.id),
            before_json=before,
            after_json=after,
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    # Phase 9 note: filter out internal staff-only reason_text before showing to citizens
    return {
        "public_reference": grv.public_reference,
        "title": grv.title,
        "description": grv.description_original,
        "version": grv.version,
    }


def withdraw_citizen_grievance(
    db: Session,
    *,
    user: User,
    raw_ref: str,
    reason: str,
    correlation_id: str,
) -> dict[str, Any]:
    grv = _get_grievance_by_ref(db, raw_ref)
    _assert_citizen_owner(grv, user)
    now = datetime.now(UTC)

    if not _can_edit_now(grv, now):
        raise AppError(
            message="The 30-minute withdrawal window has expired.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    prev_status = grv.status
    grv.status = GrievanceStatus.CLOSED
    grv.withdrawn_at = now
    grv.version += 1

    db.add(
        GrievanceStatusHistory(
            grievance_id=grv.id,
            from_status=prev_status,
            to_status=GrievanceStatus.CLOSED,
            actor_type=ActorType.CITIZEN,
            actor_id=user.id,
            reason_code="WITHDRAWN_BY_CITIZEN",
            reason_text=reason.strip()[:500] or "Withdrawn within 30-minute citizen window.",
        )
    )
    db.add(
        AuditEvent(
            actor_type=ActorType.CITIZEN,
            actor_id=user.id,
            action="GRIEVANCE_WITHDRAWN",
            entity_type="grievance",
            entity_id=str(grv.id),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return {"public_reference": grv.public_reference, "status": grv.status.value}


def respond_to_clarification(
    db: Session,
    *,
    request_id: uuid.UUID,
    user: User | None,
    clarification_token: str | None,
    response_text: str,
    language: str,
    correlation_id: str,
) -> dict[str, Any]:
    clar = db.get(ClarificationRequest, request_id)
    if clar is None:
        raise AppError(
            message="Clarification request not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    grv = db.get(Grievance, clar.grievance_id)
    if grv is None:
        raise AppError(
            message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404
        )

    settings = get_settings()
    authorized = False
    if user is not None and grv.citizen_user_id == user.id:
        authorized = True
    elif clarification_token and clar.secure_token_hash:
        expected = hmac_sha256_hex(settings.app_secret_key, f"clar:{clarification_token}")
        authorized = constant_time_equals(clar.secure_token_hash, expected)
    if not authorized:
        raise AppError(
            message="You do not have permission to reply to this clarification request.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )

    clean_reply = response_text.strip()
    if len(clean_reply) < 2:
        raise AppError(
            message="Please enter a clarification response.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    # IMPORTANT: Clarifications NEVER pause, reset, or extend SLA!
    resp = ClarificationResponse(
        request_id=clar.id,
        respondent_user_id=user.id if user else None,
        response_text=clean_reply,
        language=language,
        source_channel="WEB",
    )
    db.add(resp)
    clar.status = "ANSWERED"
    db.add(
        AuditEvent(
            actor_type=ActorType.CITIZEN if user else ActorType.GUEST,
            actor_id=user.id if user else None,
            action="CLARIFICATION_ANSWERED",
            entity_type="clarification_request",
            entity_id=str(clar.id),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return {"id": str(resp.id), "status": clar.status}


def submit_citizen_feedback(
    db: Session,
    *,
    user: User,
    raw_ref: str,
    rating: int,
    comment: str,
) -> dict[str, Any]:
    grv = _get_grievance_by_ref(db, raw_ref)
    _assert_citizen_owner(grv, user)
    if grv.status not in {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED}:
        raise AppError(
            message="Feedback can only be submitted after resolution or closure.",
            error_code=ErrorCode.POLICY_CONFLICT,
            status_code=409,
        )
    if db.scalar(select(CitizenFeedback).where(CitizenFeedback.grievance_id == grv.id)):
        raise AppError(
            message="Feedback has already been submitted for this grievance.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )
    fb = CitizenFeedback(
        grievance_id=grv.id,
        submitted_by_user_id=user.id,
        rating=rating,
        comment=comment.strip() or None,
    )
    db.add(fb)
    db.commit()
    return {"rating": fb.rating, "comment": fb.comment}


def create_demo_dispute(
    db: Session,
    *,
    user: User,
    raw_ref: str,
    reason_text: str,
) -> dict[str, Any]:
    if get_settings().app_profile != "hackfusion_demo":
        raise AppError(
            message="Dispute / reopen workflow is disabled in production profile.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    grv = _get_grievance_by_ref(db, raw_ref)
    _assert_citizen_owner(grv, user)
    dispute = CitizenDispute(
        grievance_id=grv.id,
        raised_by_user_id=user.id,
        reason_text=reason_text.strip(),
        status=DisputeStatus.OPEN,
    )
    db.add(dispute)
    db.commit()
    return {"id": str(dispute.id), "status": dispute.status.value}


def build_export_report(
    db: Session,
    *,
    user: User,
    public_references: list[str],
    correlation_id: str,
) -> dict[str, Any]:
    """Combined PDF-printable report (NO evidence bytes, NO officer identity, NO other citizens)."""
    rows: list[dict[str, Any]] = []
    for raw_ref in public_references:
        grv = _get_grievance_by_ref(db, raw_ref)
        _assert_citizen_owner(grv, user)
        dept = db.get(Department, grv.department_id) if grv.department_id else None
        cat = db.get(Category, grv.category_id) if grv.category_id else None
        sla = db.scalar(
            select(SlaInstance)
            .where(SlaInstance.grievance_id == grv.id)
            .order_by(SlaInstance.started_at.desc())
            .limit(1)
        )
        rows.append(
            {
                "public_reference": grv.public_reference,
                "title": grv.title,
                "status": grv.status.value,
                "department_name": dept.name if dept else "Assigned Department",
                "category_name": cat.category_name if cat else "General Civic Issue",
                "submitted_at": ensure_utc(grv.submitted_at).isoformat()
                if grv.submitted_at
                else None,
                "resolution_due_at": ensure_utc(sla.resolution_due_at).isoformat() if sla else None,
            }
        )

    db.add(
        AuditEvent(
            actor_type=ActorType.CITIZEN,
            actor_id=user.id,
            action="CITIZEN_REPORT_EXPORTED",
            entity_type="grievance_export",
            entity_id=str(user.id),
            after_json={"count": len(rows)},
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return {
        "generated_at": datetime.now(UTC).isoformat(),
        "count": len(rows),
        "items": rows,
        "privacy_note": "Excludes evidence attachments, internal notes, and officer identity.",
    }


def update_citizen_profile(
    db: Session,
    *,
    user: User,
    display_name: str | None,
    preferred_language: str | None,
) -> dict[str, Any]:
    if display_name is not None:
        clean = display_name.strip()
        if len(clean) < 2:
            raise AppError(
                message="Please enter your full name.",
                error_code=ErrorCode.VALIDATION_ERROR,
                status_code=422,
            )
        user.display_name = clean
    if preferred_language is not None:
        user.preferred_language = preferred_language
    db.commit()
    return {
        "display_name": user.display_name,
        "preferred_language": user.preferred_language,
        "email": user.email_normalized,
        "mobile_e164": user.mobile_e164,
    }


def link_guest_grievance(
    db: Session,
    *,
    user: User,
    raw_ref: str,
    correlation_id: str,
) -> dict[str, Any]:
    """Link a prior Guest grievance to verified Citizen account matching email hash."""
    if not user.email_normalized or not user.email_verified_at:
        raise AppError(
            message="Verify your account email before linking a guest grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    grv = _get_grievance_by_ref(db, raw_ref)
    if grv.submission_mode != SubmissionMode.GUEST or grv.citizen_user_id is not None:
        raise AppError(
            message="This grievance is not available for guest linking.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )
    gc = db.get(GuestContact, grv.guest_contact_id) if grv.guest_contact_id else None
    expected_hash = hmac_sha256_hex(
        get_settings().app_secret_key,
        f"gemail:{user.email_normalized}",
    )
    if gc is None or not constant_time_equals(gc.email_lookup_hash, expected_hash):
        raise AppError(
            message="Guest contact email does not match your verified account email.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )

    grv.citizen_user_id = user.id
    grv.submission_mode = SubmissionMode.REGISTERED_CITIZEN
    db.add(
        AuditEvent(
            actor_type=ActorType.CITIZEN,
            actor_id=user.id,
            action="GUEST_GRIEVANCE_LINKED",
            entity_type="grievance",
            entity_id=str(grv.id),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return {"linked": True, "public_reference": grv.public_reference}
