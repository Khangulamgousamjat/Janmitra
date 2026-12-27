"""Phase 10A FastAPI routes: Flag-gated District / Municipal Admin & Field-Worker APIs."""

from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_permissions, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import AssignmentType, GrievanceStatus, PriorityLevel, RoleCode, SlaState
from app.db.session import get_db
from app.models.ai import AiAgentStep, AiRecommendation, DuplicateCandidate, RagRetrieval
from app.models.governance import DataAccessEvent
from app.models.grievance import (
    Assignment,
    Grievance,
    GrievanceStatusHistory,
    InternalNote,
    SlaInstance,
)
from app.models.identity import Department, Jurisdiction, Role, User, UserRoleAssignment
from app.models.reference import Category, DemoHistoricalGrievance
from app.models.workflow import (
    ClarificationRequest,
    ClarificationResponse,
    Escalation,
    EvidenceFile,
)
from app.services.citizen_service import sanitize_public_ref

local_admin_router = APIRouter(tags=["local_admin"])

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
ScopeLeadDep = Annotated[AuthContext, Depends(require_permissions("stats.scope.read"))]
AssignDep = Annotated[AuthContext, Depends(require_permissions("grievance.assign"))]


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


def _is_personal_only(ctx: AuthContext) -> bool:
    perms = set(ctx.permissions)
    return "stats.personal.only" in perms and "stats.scope.read" not in perms


@local_admin_router.get("/officer/dashboard")
def officer_dashboard(request: Request, db: DbDep, ctx: StaffDep) -> dict[str, Any]:
    """
    Personal-only KPIs for worker-scoped accounts (v8.3) vs aggregate KPIs for leads!
    """
    now = datetime.now(UTC)
    personal_only = _is_personal_only(ctx)

    if personal_only:
        my_grv_ids = db.scalars(
            select(Assignment.grievance_id).where(
                Assignment.assignee_user_id == ctx.user.id,
                Assignment.active.is_(True),
            )
        ).all()
        rows = (
            db.scalars(select(Grievance).where(Grievance.id.in_(my_grv_ids))).all()
            if my_grv_ids
            else []
        )
        kpis = {
            "assigned_total": len(rows),
            "pending_review": sum(
                1 for r in rows if r.status == GrievanceStatus.PENDING_OFFICER_REVIEW
            ),
            "in_progress": sum(
                1
                for r in rows
                if r.status in {GrievanceStatus.ASSIGNED, GrievanceStatus.IN_PROGRESS}
            ),
            "resolved": sum(
                1 for r in rows if r.status in {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED}
            ),
        }
        scope_mode = "PERSONAL_ONLY"
    else:
        rows = db.scalars(select(Grievance)).all()
        active_primary_ids = set(
            db.scalars(
                select(Assignment.grievance_id).where(
                    Assignment.assignment_type == AssignmentType.PRIMARY,
                    Assignment.active.is_(True),
                )
            ).all()
        )
        overdue_count = sum(
            1
            for s in db.scalars(
                select(SlaInstance).where(SlaInstance.state == SlaState.ACTIVE)
            ).all()
            if ensure_utc(s.resolution_due_at) < now  # type: ignore[operator]
        )
        escalated_count = len(
            db.scalars(select(Escalation).where(Escalation.status == "OPEN")).all()
        )
        kpis = {
            "total": len(rows),
            "unassigned": sum(
                1
                for r in rows
                if r.id not in active_primary_ids
                and r.status
                not in {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED, GrievanceStatus.REJECTED}
            ),
            "overdue": overdue_count,
            "critical": sum(1 for r in rows if r.priority == PriorityLevel.CRITICAL),
            "awaiting_review": sum(
                1 for r in rows if r.status == GrievanceStatus.PENDING_OFFICER_REVIEW
            ),
            "escalated": escalated_count,
        }
        scope_mode = "SCOPED_LEAD"

    return make_success_response(
        data={
            "scope_mode": scope_mode,
            "kpis": kpis,
            "permissions": ctx.permissions,
            "role": ctx.role.value,
        },
        message="Dashboard metrics loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/queue")
def officer_queue(
    request: Request,
    db: DbDep,
    ctx: StaffDep,
    status: Annotated[str | None, Query()] = None,
    priority: Annotated[str | None, Query()] = None,
    search: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 15,
) -> dict[str, Any]:
    personal_only = _is_personal_only(ctx)
    if personal_only:
        my_grv_ids = db.scalars(
            select(Assignment.grievance_id).where(
                Assignment.assignee_user_id == ctx.user.id,
                Assignment.active.is_(True),
            )
        ).all()
        rows = (
            db.scalars(
                select(Grievance)
                .where(Grievance.id.in_(my_grv_ids))
                .order_by(Grievance.submitted_at.desc())
            ).all()
            if my_grv_ids
            else []
        )
    else:
        rows = db.scalars(select(Grievance).order_by(Grievance.submitted_at.desc())).all()

    if status:
        sf = status.strip().upper()
        rows = [r for r in rows if r.status.value == sf]
    if priority:
        pf = priority.strip().upper()
        rows = [r for r in rows if r.priority.value == pf]
    if search:
        needle = search.strip().lower()
        rows = [
            r for r in rows if needle in r.public_reference.lower() or needle in r.title.lower()
        ]

    start = max(0, (page - 1) * page_size)
    page_rows = rows[start : start + page_size]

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
                "sensitive": r.sensitive,
                "identity_hiding": r.identity_hiding,
                "auto_close_blocked": bool(r.sensitive or r.identity_hiding),
                "department_name": dept.name if dept else "Assigned Department",
                "submitted_at": ensure_utc(r.submitted_at).isoformat() if r.submitted_at else None,
                "resolution_due_at": ensure_utc(sla.resolution_due_at).isoformat() if sla else None,
                "version": r.version,
            }
        )

    return make_success_response(
        data={
            "scope_mode": "PERSONAL_ONLY" if personal_only else "SCOPED_LEAD",
            "items": items,
            "total": len(rows),
            "page": page,
            "page_size": page_size,
        },
        message="Queue loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/grievances/{public_ref}")
def officer_grievance_detail(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    ref = sanitize_public_ref(public_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )

    # Least-privilege guard: worker-scoped account may inspect only assigned cases
    # unless explicitly granted stats.scope.read or citizen.pii.audit_read.
    if _is_personal_only(ctx) and "citizen.pii.audit_read" not in set(ctx.permissions):
        assigned = db.scalar(
            select(Assignment).where(
                Assignment.grievance_id == grv.id,
                Assignment.assignee_user_id == ctx.user.id,
                Assignment.active.is_(True),
            )
        )
        if assigned is None:
            raise AppError(
                message="You do not have permission to inspect this unassigned grievance.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )

    # Log sensitive-data access explicitly whenever inspecting a sensitive/identity-hidden case
    if grv.sensitive or grv.identity_hiding:
        db.add(
            DataAccessEvent(
                actor_id=ctx.user.id,
                subject_type="grievance",
                subject_id=str(grv.id),
                access_type="STAFF_DETAIL_VIEW",
                purpose_code="GRIEVANCE_RESOLUTION",
            )
        )
        db.commit()

    dept = db.get(Department, grv.department_id) if grv.department_id else None
    cat = db.get(Category, grv.category_id) if grv.category_id else None
    sla = db.scalar(
        select(SlaInstance)
        .where(SlaInstance.grievance_id == grv.id)
        .order_by(SlaInstance.started_at.desc())
        .limit(1)
    )
    active_asn = db.scalar(
        select(Assignment).where(
            Assignment.grievance_id == grv.id,
            Assignment.assignment_type == AssignmentType.PRIMARY,
            Assignment.active.is_(True),
        )
    )
    assignee = db.get(User, active_asn.assignee_user_id) if active_asn else None

    uploads = db.scalars(
        select(EvidenceFile).where(
            EvidenceFile.grievance_id == grv.id,
            EvidenceFile.deleted_at.is_(None),
        )
    ).all()
    notes = db.scalars(
        select(InternalNote)
        .where(InternalNote.grievance_id == grv.id)
        .order_by(InternalNote.created_at.desc())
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
    clar_out = []
    for c in clarifications:
        resps = db.scalars(
            select(ClarificationResponse).where(ClarificationResponse.request_id == c.id)
        ).all()
        clar_out.append(
            {
                "id": str(c.id),
                "question": c.question,
                "status": c.status,
                "responses": [
                    {
                        "id": str(r.id),
                        "response_text": r.response_text,
                        "submitted_at": ensure_utc(r.submitted_at).isoformat(),  # type: ignore[union-attr]
                    }
                    for r in resps
                ],
            }
        )

    latest_rec = db.scalar(
        select(AiRecommendation)
        .where(AiRecommendation.grievance_id == grv.id)
        .order_by(AiRecommendation.created_at.desc())
        .limit(1)
    )
    dup_count = len(
        db.scalars(
            select(DuplicateCandidate).where(DuplicateCandidate.source_grievance_id == grv.id)
        ).all()
    )

    rag_precedents: list[dict[str, Any]] = []
    rag_evidence_rationale: str | None = None
    rag_retrieval_method: str | None = None
    if latest_rec is not None:
        rag_rows = db.scalars(
            select(RagRetrieval)
            .where(RagRetrieval.ai_run_id == latest_rec.ai_run_id)
            .order_by(RagRetrieval.rank.asc())
        ).all()
        if rag_rows:
            rec_ids = [r.source_record_id for r in rag_rows]
            hist_map = {
                h.source_grievance_id: h
                for h in db.scalars(
                    select(DemoHistoricalGrievance).where(
                        DemoHistoricalGrievance.source_grievance_id.in_(rec_ids)
                    )
                ).all()
            }
            for r in rag_rows:
                h = hist_map.get(r.source_record_id)
                rag_precedents.append(
                    {
                        "source_record_id": r.source_record_id,
                        "rank": r.rank,
                        "similarity_score": r.similarity_score,
                        "evidence_summary": r.evidence_summary,
                        "taluka": h.broad_location_taluka if h else None,
                        "status": h.status if h else None,
                        "resolution_text": h.resolution_text if h else None,
                        "resolution_actor": h.resolution_actor if h else None,
                        "citizen_feedback": h.citizen_feedback if h else None,
                        "sla_days": h.sla_days if h else None,
                        "note": "Supporting evidence only — not the final decision.",
                    }
                )
        rag_step = db.scalar(
            select(AiAgentStep).where(
                AiAgentStep.ai_run_id == latest_rec.ai_run_id,
                AiAgentStep.step_name == "rag_context",
            )
        )
        if rag_step and isinstance(rag_step.output_json, dict):
            s_data = rag_step.output_json.get("data") or {}
            rag_evidence_rationale = s_data.get("evidence_rationale")
            rag_retrieval_method = s_data.get("retrieval_method")

    return make_success_response(
        data={
            "public_reference": grv.public_reference,
            "title": grv.title,
            "description": grv.description_original,
            "language": grv.description_language,
            "status": grv.status.value,
            "priority": grv.priority.value,
            "sensitive": grv.sensitive,
            "identity_hiding": grv.identity_hiding,
            "identity_shield": {
                "protected": bool(grv.identity_hiding),
                "label": (
                    "Identity Protected (Sensitive Case)"
                    if grv.identity_hiding
                    else "Standard Visibility"
                ),
            },
            "policy_gate": {
                "source_of_truth": "grievance_category_master",
                "sensitive": bool(grv.sensitive),
                "identity_hiding": bool(grv.identity_hiding),
                "auto_close_blocked": bool(grv.sensitive or grv.identity_hiding),
                "requires_human_review": bool(grv.sensitive or grv.identity_hiding),
            },
            "department_name": dept.name if dept else "Assigned Department",
            "category_name": cat.category_name if cat else "General Civic Issue",
            "resolution_due_at": ensure_utc(sla.resolution_due_at).isoformat() if sla else None,
            "sla_state": sla.state.value if sla else None,
            "version": grv.version,
            "active_assignee": (
                {"id": str(assignee.id), "display_name": assignee.display_name}
                if assignee
                else None
            ),
            "evidence": [
                {
                    "id": str(u.id),
                    "original_filename": u.original_filename,
                    "file_kind": u.file_kind.value,
                    "scan_status": u.scan_status.value,
                }
                for u in uploads
            ],
            "ai_advisory": (
                {
                    "recommendation_type": latest_rec.recommendation_type,
                    "rationale_summary": latest_rec.rationale_summary,
                    "policy_rule_ref": latest_rec.policy_rule_ref,
                    "confidence": latest_rec.confidence,
                    "review_state": latest_rec.review_state.value,
                    "duplicate_candidates_count": dup_count,
                    "rag_retrieval_method": rag_retrieval_method,
                    "rag_evidence_rationale": rag_evidence_rationale,
                    "rag_precedents": rag_precedents,
                }
                if latest_rec
                else {"duplicate_candidates_count": dup_count, "rag_precedents": []}
            ),
            "internal_notes": [
                {
                    "id": str(n.id),
                    "body": n.body,
                    "created_at": ensure_utc(n.created_at).isoformat(),  # type: ignore[union-attr]
                }
                for n in notes
            ],
            "clarifications": clar_out,
            "timeline": [
                {
                    "to_status": h.to_status.value,
                    "reason_code": h.reason_code,
                    "reason_text": h.reason_text,
                    "created_at": ensure_utc(h.created_at).isoformat(),  # type: ignore[union-attr]
                }
                for h in history
            ],
            "permissions": ctx.permissions,
        },
        message="Staff grievance detail loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/map-summary")
def privacy_safe_map_summary(request: Request, db: DbDep, _ctx: ScopeLeadDep) -> dict[str, Any]:
    """Aggregated jurisdiction counts ONLY — ZERO citizen names, phones, or exact GPS!"""
    counts: dict[str, int] = {}
    for grv in db.scalars(select(Grievance)).all():
        jur = db.get(Jurisdiction, grv.jurisdiction_id) if grv.jurisdiction_id else None
        key = jur.name if jur else "Unmapped Area"
        counts[key] = counts.get(key, 0) + 1
    items = [{"area_name": k, "grievance_count": v} for k, v in sorted(counts.items())]
    return make_success_response(
        data={
            "items": items,
            "privacy_note": (
                "Aggregated counts only — excludes citizen identity and exact coordinates."
            ),
        },
        message="Privacy-safe map summary loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/duplicate-candidates")
def list_duplicate_candidates(request: Request, db: DbDep, _ctx: ScopeLeadDep) -> dict[str, Any]:
    """Staff-lead-only duplicate cluster review list."""
    rows = db.scalars(
        select(DuplicateCandidate).order_by(DuplicateCandidate.combined_score.desc()).limit(50)
    ).all()
    items = []
    for d in rows:
        src = db.get(Grievance, d.source_grievance_id)
        cand = db.get(Grievance, d.candidate_grievance_id)
        items.append(
            {
                "id": str(d.id),
                "source_public_reference": src.public_reference if src else None,
                "candidate_public_reference": cand.public_reference if cand else None,
                "combined_score": d.combined_score,
                "semantic_score": d.semantic_score,
                "recommendation": d.recommendation,
                "review_state": d.review_state.value,
            }
        )
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Duplicate candidates loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/admin/local/staff-list")
def list_assignable_staff(request: Request, db: DbDep, _ctx: AssignDep) -> dict[str, Any]:
    role = db.scalar(select(Role).where(Role.code == RoleCode.DISTRICT_MUNICIPAL_ADMIN))
    if not role:
        return make_success_response(
            data={"items": [], "total": 0},
            message="No local staff role found.",
            correlation_id=_cid(request),
            schema_version=get_settings().schema_version,
        )
    user_ids = db.scalars(
        select(UserRoleAssignment.user_id).where(
            UserRoleAssignment.role_id == role.id,
            UserRoleAssignment.status == "ACTIVE",
        )
    ).all()
    users = db.scalars(select(User).where(User.id.in_(user_ids))).all() if user_ids else []
    items = [
        {"id": str(u.id), "display_name": u.display_name, "email": u.email_normalized}
        for u in users
    ]
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Assignable staff loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
