"""Phase 10A FastAPI routes: Flag-gated District / Municipal Admin & Field-Worker APIs."""

import secrets
import uuid
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_permissions, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import (
    ActorType,
    AssignmentType,
    EvidenceStage,
    GrievanceStatus,
    NotificationChannel,
    PriorityLevel,
    ProcessingStatus,
    ReviewState,
    RoleCode,
    SlaState,
)
from app.db.session import get_db
from app.models.ai import (
    AiAgentStep,
    AiRecommendation,
    AiRun,
    DuplicateCandidate,
    IncidentGrievanceLink,
    IncidentGroup,
    RagRetrieval,
)
from app.models.governance import AuditEvent, DataAccessEvent
from app.models.grievance import (
    Assignment,
    Grievance,
    GrievanceStatusHistory,
    InternalNote,
    SlaInstance,
)
from app.models.identity import (
    Department,
    DepartmentChannel,
    Jurisdiction,
    Role,
    User,
    UserRoleAssignment,
)
from app.models.reference import Category, CategoryPolicyVersion, DemoHistoricalGrievance
from app.models.workflow import (
    ClarificationRequest,
    ClarificationResponse,
    Escalation,
    EvidenceFile,
    Notification,
    WorkOrder,
)
from app.services.citizen_service import sanitize_public_ref
from app.services.storage_service import (
    detect_file_kind_from_bytes,
    scan_bytes_for_malware,
    store_private_evidence_bytes,
)

# Privacy-safe aggregated Nanded district taluka centroids (NO exact citizen GPS pins!).
_NANDED_TALUKA_HOTSPOT_COORDS: dict[str, tuple[float, float, float, float]] = {
    "nanded": (19.1383, 77.3210, 42, 48),
    "ardhapur": (19.2830, 77.3510, 46, 35),
    "mudkhed": (19.1667, 77.5167, 56, 46),
    "bhokar": (19.2167, 77.6667, 68, 40),
    "umri": (19.0500, 77.6667, 67, 55),
    "loha": (18.9667, 77.1167, 26, 60),
    "kandhar": (18.8833, 77.2000, 32, 68),
    "mukhed": (18.7000, 77.3667, 45, 80),
    "degloor": (18.5500, 77.5833, 62, 89),
    "biloli": (18.7667, 77.7333, 73, 72),
    "dharmabad": (18.9000, 77.8500, 82, 63),
    "naigaon": (18.8500, 77.5167, 55, 67),
    "himayatnagar": (19.4500, 77.8167, 77, 23),
    "hadgaon": (19.5000, 77.6667, 64, 18),
    "kinwat": (19.6333, 78.2000, 90, 12),
    "mahur": (19.8333, 77.9167, 78, 8),
}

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
    sensitive_only: Annotated[bool, Query()] = False,
    sla_alert_only: Annotated[bool, Query()] = False,
    duplicate_only: Annotated[bool, Query()] = False,
    reopened_only: Annotated[bool, Query()] = False,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 50,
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
        dept_map_for_search = {
            d.id: d.name.lower() for d in db.scalars(select(Department)).all()
        }
        rows = [
            r
            for r in rows
            if needle in r.public_reference.lower()
            or needle in (r.title or "").lower()
            or needle in (r.description or "").lower()
            or (r.department_id is not None and needle in dept_map_for_search.get(r.department_id, ""))
        ]
    if sensitive_only:
        rows = [r for r in rows if r.sensitive or r.identity_hiding]
    if reopened_only:
        rows = [r for r in rows if r.status == GrievanceStatus.REOPENED]

    # Batch-load all related rows in flat IN(...) queries (eliminates ~10x N+1 round-trips!).
    grv_ids = [r.id for r in rows]
    dept_ids = {r.department_id for r in rows if r.department_id}
    depts_by_id = (
        {d.id: d for d in db.scalars(select(Department).where(Department.id.in_(dept_ids))).all()}
        if dept_ids
        else {}
    )

    sla_by_grv: dict[uuid.UUID, SlaInstance] = {}
    rec_by_grv: dict[uuid.UUID, AiRecommendation] = {}
    run_by_grv: dict[uuid.UUID, AiRun] = {}
    ps_by_run: dict[uuid.UUID, AiAgentStep] = {}
    rag_count_by_run: dict[uuid.UUID, int] = {}
    dup_count_by_grv: dict[uuid.UUID, int] = {}
    inc_link_by_grv: dict[uuid.UUID, IncidentGrievanceLink] = {}
    inc_group_by_id: dict[uuid.UUID, IncidentGroup] = {}
    inc_count_by_group: dict[uuid.UUID, int] = {}
    open_escs_by_grv: dict[uuid.UUID, list[Escalation]] = {}

    if grv_ids:
        for s in db.scalars(
            select(SlaInstance)
            .where(SlaInstance.grievance_id.in_(grv_ids))
            .order_by(SlaInstance.started_at.desc())
        ).all():
            sla_by_grv.setdefault(s.grievance_id, s)

        for ar in db.scalars(
            select(AiRecommendation)
            .where(AiRecommendation.grievance_id.in_(grv_ids))
            .order_by(AiRecommendation.id.desc())
        ).all():
            rec_by_grv.setdefault(ar.grievance_id, ar)

        for run in db.scalars(
            select(AiRun)
            .where(AiRun.grievance_id.in_(grv_ids))
            .order_by(AiRun.started_at.desc())
        ).all():
            run_by_grv.setdefault(run.grievance_id, run)

        run_ids = [run.id for run in run_by_grv.values()]
        if run_ids:
            for ps in db.scalars(
                select(AiAgentStep).where(
                    AiAgentStep.ai_run_id.in_(run_ids),
                    AiAgentStep.step_name == "priority_sla",
                )
            ).all():
                ps_by_run.setdefault(ps.ai_run_id, ps)
            for rid, cnt in db.execute(
                select(RagRetrieval.ai_run_id, func.count(RagRetrieval.id))
                .where(RagRetrieval.ai_run_id.in_(run_ids))
                .group_by(RagRetrieval.ai_run_id)
            ).all():
                rag_count_by_run[rid] = int(cnt)

        for gid, cnt in db.execute(
            select(DuplicateCandidate.source_grievance_id, func.count(DuplicateCandidate.id))
            .where(DuplicateCandidate.source_grievance_id.in_(grv_ids))
            .group_by(DuplicateCandidate.source_grievance_id)
        ).all():
            dup_count_by_grv[gid] = int(cnt)

        for lk in db.scalars(
            select(IncidentGrievanceLink).where(
                IncidentGrievanceLink.grievance_id.in_(grv_ids),
                IncidentGrievanceLink.active.is_(True),
            )
        ).all():
            inc_link_by_grv.setdefault(lk.grievance_id, lk)

        grp_ids = {lk.incident_group_id for lk in inc_link_by_grv.values()}
        if grp_ids:
            inc_group_by_id = {
                g.id: g
                for g in db.scalars(
                    select(IncidentGroup).where(IncidentGroup.id.in_(grp_ids))
                ).all()
            }
            for grp_id, cnt in db.execute(
                select(IncidentGrievanceLink.incident_group_id, func.count(IncidentGrievanceLink.id))
                .where(
                    IncidentGrievanceLink.incident_group_id.in_(grp_ids),
                    IncidentGrievanceLink.active.is_(True),
                )
                .group_by(IncidentGrievanceLink.incident_group_id)
            ).all():
                inc_count_by_group[grp_id] = int(cnt)

        for esc in db.scalars(
            select(Escalation).where(
                Escalation.grievance_id.in_(grv_ids),
                Escalation.status == "OPEN",
            )
        ).all():
            open_escs_by_grv.setdefault(esc.grievance_id, []).append(esc)

    enriched: list[dict[str, Any]] = []
    for r in rows:
        dept = depts_by_id.get(r.department_id) if r.department_id else None
        sla = sla_by_grv.get(r.id)
        rec = rec_by_grv.get(r.id)
        latest_run = run_by_grv.get(r.id)
        breach_risk = None
        holistic_priority = None
        rag_cases_count = 0
        if latest_run is not None:
            ps_step = ps_by_run.get(latest_run.id)
            if ps_step and isinstance(ps_step.output_json, dict):
                ps_data = ps_step.output_json.get("data") or {}
                breach_risk = ps_data.get("breach_risk_forecast")
                holistic_priority = ps_data.get("holistic_priority")
            rag_cases_count = rag_count_by_run.get(latest_run.id, 0)

        dup_count = dup_count_by_grv.get(r.id, 0)
        inc_link = inc_link_by_grv.get(r.id)
        inc_ref = None
        inc_count = 0
        if inc_link is not None:
            inc_group = inc_group_by_id.get(inc_link.incident_group_id)
            if inc_group is not None:
                inc_ref = inc_group.incident_reference
                inc_count = inc_count_by_group.get(inc_group.id, 0)

        open_escs = open_escs_by_grv.get(r.id, [])
        sla_state_val = sla.state.value if sla else None
        has_sla_alert = (
            sla_state_val == SlaState.BREACHED.value
            or len(open_escs) > 0
            or breach_risk in {"HIGH", "CRITICAL"}
        )

        if sla_alert_only and not has_sla_alert:
            continue
        if duplicate_only and dup_count == 0 and inc_ref is None:
            continue

        pv = rec.proposed_value if rec and isinstance(rec.proposed_value, dict) else {}
        pg_decision = str(
            pv.get("policy_gate_decision")
            or (
                "SENSITIVE_NEVER_AUTO_CLOSE"
                if r.sensitive
                else ("HUMAN_REVIEW_REQUIRED" if r.identity_hiding else "ELIGIBLE_FOR_SAFE_ROUTING")
            )
        )
        if r.sensitive:
            pg_reason = (
                "Sensitive category — auto-close permanently blocked; human review required."
            )
        elif r.identity_hiding:
            pg_reason = "Identity-hiding safeguard active — human officer review mandatory."
        elif pv.get("human_review_required"):
            pg_reason = "Policy gate flagged for human review (confidence/master-sheet rule)."
        else:
            pg_reason = "Cleared Category Master policy gate."

        enriched.append(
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
                "sla_state": sla_state_val,
                "breach_risk_forecast": breach_risk,
                "escalation_alerts": [
                    {
                        "type": e.escalation_type,
                        "status": e.status,
                        "trigger_rule": e.trigger_rule,
                    }
                    for e in open_escs
                ],
                "active_escalations_count": len(open_escs),
                "has_sla_alert": has_sla_alert,
                "ai_summary": rec.rationale_summary if rec else None,
                "sentiment": pv.get("sentiment") or "NEUTRAL",
                "ai_confidence": round(float(rec.confidence), 2) if rec else None,
                "policy_gate_decision": pg_decision,
                "policy_gate_reason": pg_reason,
                "policy_rule_refs": pv.get("rule_ids") or [],
                "rag_cases_count": rag_cases_count,
                "holistic_priority": holistic_priority,
                "holistic_priority_score": (
                    holistic_priority.get("score") if isinstance(holistic_priority, dict) else None
                ),
                "holistic_priority_level": (
                    holistic_priority.get("level") if isinstance(holistic_priority, dict) else None
                ),
                "ethics_guardrails": pv.get("ethics_guardrails")
                or {
                    "auto_reject_forbidden": True,
                    "legal_liability_forbidden": True,
                    "sensitive_auto_close_forbidden": True,
                },
                "advisory_only": True,
                "is_verified_fact": False,
                "duplicate_candidates_count": dup_count,
                "incident_reference": inc_ref,
                "incident_linked_count": inc_count,
                "version": r.version,
            }
        )

    total = len(enriched)
    start = max(0, (page - 1) * page_size)
    page_items = enriched[start : start + page_size]

    return make_success_response(
        data={
            "scope_mode": "PERSONAL_ONLY" if personal_only else "SCOPED_LEAD",
            "items": page_items,
            "total": total,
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
    incident_group_info: dict[str, Any] | None = None
    my_link = db.scalar(
        select(IncidentGrievanceLink).where(
            IncidentGrievanceLink.grievance_id == grv.id,
            IncidentGrievanceLink.active.is_(True),
        )
    )
    if my_link is not None:
        grp = db.get(IncidentGroup, my_link.incident_group_id)
        if grp is not None:
            member_links = db.scalars(
                select(IncidentGrievanceLink).where(
                    IncidentGrievanceLink.incident_group_id == grp.id,
                    IncidentGrievanceLink.active.is_(True),
                )
            ).all()
            peer_ids = [ml.grievance_id for ml in member_links if ml.grievance_id != grv.id]
            peers_by_id = (
                {
                    p.id: p.public_reference
                    for p in db.scalars(select(Grievance).where(Grievance.id.in_(peer_ids))).all()
                }
                if peer_ids
                else {}
            )
            peer_refs = [peers_by_id[pid] for pid in peer_ids if pid in peers_by_id]
            incident_group_info = {
                "incident_reference": grp.incident_reference,
                "title": grp.title,
                "status": grp.status,
                "linked_grievances_count": len(member_links),
                "peer_references": peer_refs,
                "individual_id_preserved": True,
            }

    rag_precedents: list[dict[str, Any]] = []
    rag_evidence_rationale: str | None = None
    rag_retrieval_method: str | None = None
    ai_sentiment: str | None = None
    if latest_rec is not None:
        if isinstance(latest_rec.proposed_value, dict):
            raw_sent = latest_rec.proposed_value.get("sentiment")
            if isinstance(raw_sent, str):
                ai_sentiment = raw_sent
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

    rec_pv = (
        latest_rec.proposed_value
        if latest_rec and isinstance(latest_rec.proposed_value, dict)
        else {}
    )
    holistic_priority_detail = rec_pv.get("holistic_priority")
    ethics_guardrails_detail = rec_pv.get("ethics_guardrails") or {
        "auto_reject_forbidden": True,
        "legal_liability_forbidden": True,
        "sensitive_auto_close_forbidden": True,
    }
    disclaimer_msg = (
        "AI advisory only — summaries, risk scores, priority scores, and image assessments "
        "are NOT verified facts and require human officer verification."
    )

    work_orders = db.scalars(
        select(WorkOrder)
        .where(WorkOrder.grievance_id == grv.id)
        .order_by(WorkOrder.created_at.desc())
        .limit(10)
    ).all()
    dispatched_notifs = db.scalars(
        select(Notification)
        .where(Notification.grievance_id == grv.id)
        .order_by(Notification.created_at.desc())
        .limit(12)
    ).all()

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
            "incident_group": incident_group_info,
            "evidence": [
                {
                    "id": str(u.id),
                    "original_filename": u.original_filename,
                    "file_kind": u.file_kind.value,
                    "evidence_stage": u.evidence_stage.value,
                    "scan_status": u.scan_status.value,
                    "download_url": (
                        f"/api/v1/grievances/{grv.public_reference}/evidence/{u.id}/content"
                    ),
                }
                for u in uploads
            ],
            "before_after_evidence": {
                "before": [
                    {
                        "id": str(u.id),
                        "original_filename": u.original_filename,
                        "download_url": (
                            f"/api/v1/grievances/{grv.public_reference}/evidence/{u.id}/content"
                        ),
                    }
                    for u in uploads
                    if u.evidence_stage == EvidenceStage.RESOLUTION_BEFORE
                ],
                "after": [
                    {
                        "id": str(u.id),
                        "original_filename": u.original_filename,
                        "download_url": (
                            f"/api/v1/grievances/{grv.public_reference}/evidence/{u.id}/content"
                        ),
                    }
                    for u in uploads
                    if u.evidence_stage == EvidenceStage.RESOLUTION_AFTER
                ],
            },
            "ai_advisory": (
                {
                    "recommendation_type": latest_rec.recommendation_type,
                    "rationale_summary": latest_rec.rationale_summary,
                    "policy_rule_ref": latest_rec.policy_rule_ref,
                    "confidence": latest_rec.confidence,
                    "review_state": latest_rec.review_state.value,
                    "sentiment": ai_sentiment,
                    "duplicate_candidates_count": dup_count,
                    "rag_retrieval_method": rag_retrieval_method,
                    "rag_evidence_rationale": rag_evidence_rationale,
                    "rag_precedents": rag_precedents,
                    "holistic_priority": holistic_priority_detail,
                    "ethics_guardrails": ethics_guardrails_detail,
                    "advisory_only": True,
                    "is_verified_fact": False,
                    "verification_disclaimer": disclaimer_msg,
                    "explainability": {
                        "confidence": latest_rec.confidence,
                        "retrieved_cases_count": len(rag_precedents),
                        "retrieved_case_ids": [p["source_record_id"] for p in rag_precedents],
                        "exact_policy_rules": rec_pv.get("rule_ids") or [],
                        "why_human_review": (
                            "Sensitive/protected category — auto-close permanently blocked."
                            if grv.sensitive
                            else "Human officer retains final rejection & closure authority."
                        ),
                    },
                }
                if latest_rec
                else {
                    "duplicate_candidates_count": dup_count,
                    "rag_precedents": [],
                    "advisory_only": True,
                    "is_verified_fact": False,
                    "verification_disclaimer": disclaimer_msg,
                }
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
            "work_orders": [
                {
                    "external_reference": w.external_reference,
                    "mock_mode": w.mock_mode,
                    "status": w.status,
                    "payload_hash": w.payload_hash[:12],
                }
                for w in work_orders
            ],
            "notifications_dispatched": [
                {
                    "event_type": n.event_type,
                    "channel": n.channel.value,
                    "status": n.status,
                }
                for n in dispatched_notifs
            ],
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


@local_admin_router.get("/officer/bottlenecks")
def officer_bottleneck_insights(
    request: Request, db: DbDep, _ctx: ScopeLeadDep
) -> dict[str, Any]:
    """Department supervisor bottleneck & chronic recurrence insights (lead-only)."""
    from app.services.workflow_service import compute_bottleneck_insights

    data = compute_bottleneck_insights(db)
    return make_success_response(
        data=data,
        message="Department bottleneck insights loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/categories")
def list_master_categories(
    request: Request,
    db: DbDep,
    _ctx: StaffDep,
    sensitive: Annotated[bool | None, Query()] = None,
    department_id: Annotated[str | None, Query(max_length=40)] = None,
) -> dict[str, Any]:
    """Staff-only authoritative Grievance Category Master Sheet (Source of Truth)."""
    cats = db.scalars(
        select(Category).where(Category.active.is_(True)).order_by(Category.source_category_id)
    ).all()
    depts = {d.id: d for d in db.scalars(select(Department)).all()}
    policies: dict[uuid.UUID, CategoryPolicyVersion] = {}
    for p in db.scalars(
        select(CategoryPolicyVersion)
        .where(CategoryPolicyVersion.effective_to.is_(None))
        .order_by(CategoryPolicyVersion.policy_version.desc())
    ).all():
        policies.setdefault(p.category_id, p)

    dept_filter = department_id.strip().upper() if department_id and department_id.strip() else None
    items = []
    for cat in cats:
        dept = depts.get(cat.responsible_department_id)
        if dept_filter and (dept is None or dept.source_department_id != dept_filter):
            continue
        pol = policies.get(cat.id)
        is_sensitive = bool(pol.sensitive) if pol else False
        if sensitive is not None and is_sensitive != sensitive:
            continue
        items.append(
            {
                "category_id": cat.source_category_id,
                "category_name": cat.category_name,
                "subcategory_name": cat.subcategory_name,
                "department_id": dept.source_department_id if dept else None,
                "department_name": dept.name if dept else None,
                "default_assignee": cat.default_assignee_source,
                "sla_days": pol.sla_days if pol else 7,
                "sensitive": is_sensitive,
                "identity_hiding": bool(pol.identity_hiding) if pol else False,
                "default_priority": pol.default_priority.value if pol else "MEDIUM",
                "auto_resolution_allowed": bool(pol.auto_resolution_allowed) if pol else False,
                "policy_note": pol.policy_note if pol else None,
                "data_origin": "SYNTHETIC_DEMO",
            }
        )
    return make_success_response(
        data={"items": items, "total": len(items), "source_of_truth": "grievance_category_master"},
        message="Grievance Category Master loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/departments")
def list_officer_departments(
    request: Request,
    db: DbDep,
    _ctx: StaffDep,
) -> dict[str, Any]:
    """Staff-only Department Directory including synthetic mock routing metadata."""
    depts = db.scalars(
        select(Department).where(Department.active.is_(True)).order_by(Department.source_department_id)
    ).all()
    channels_by_dept: dict[uuid.UUID, list[dict[str, Any]]] = {}
    for ch in db.scalars(select(DepartmentChannel).where(DepartmentChannel.active.is_(True))).all():
        channels_by_dept.setdefault(ch.department_id, []).append(
            {
                "channel_type": ch.channel_type.value,
                "endpoint_ref": ch.endpoint_ref,
                "is_mock": bool(ch.is_mock),
                "is_real_contact": bool(ch.is_real_contact),
            }
        )
    items = [
        {
            "department_id": d.source_department_id,
            "name": d.name,
            "service_scope": d.service_scope,
            "jurisdiction_type": d.jurisdiction_type,
            "jurisdiction_mapping": d.jurisdiction_mapping,
            "is_mock_data": bool(d.is_mock_data),
            "channels": channels_by_dept.get(d.id, []),
            "data_origin": "SYNTHETIC_DEMO" if d.is_mock_data else "LIVE",
        }
        for d in depts
    ]
    return make_success_response(
        data={"items": items, "total": len(items), "source_dataset": "department_directory"},
        message="Department Directory loaded (synthetic mock channels must not be contacted).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/history")
def search_mock_grievance_history(
    request: Request,
    db: DbDep,
    _ctx: StaffDep,
    q: Annotated[str | None, Query(max_length=120)] = None,
    category_id: Annotated[str | None, Query(max_length=40)] = None,
    department_id: Annotated[str | None, Query(max_length=40)] = None,
    taluka: Annotated[str | None, Query(max_length=80)] = None,
    sensitive: Annotated[bool | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> dict[str, Any]:
    """Staff-only search over the 800-row synthetic Mock Grievance History dataset."""
    stmt = select(DemoHistoricalGrievance)
    if category_id and category_id.strip():
        cat = db.scalar(
            select(Category).where(Category.source_category_id == category_id.strip().upper())
        )
        if cat is None:
            return make_success_response(
                data={"items": [], "total": 0, "data_origin": "SYNTHETIC_DEMO"},
                message="Historical cases loaded.",
                correlation_id=_cid(request),
                schema_version=get_settings().schema_version,
            )
        stmt = stmt.where(DemoHistoricalGrievance.category_id == cat.id)
    if department_id and department_id.strip():
        dept = db.scalar(
            select(Department).where(
                Department.source_department_id == department_id.strip().upper()
            )
        )
        if dept is None:
            return make_success_response(
                data={"items": [], "total": 0, "data_origin": "SYNTHETIC_DEMO"},
                message="Historical cases loaded.",
                correlation_id=_cid(request),
                schema_version=get_settings().schema_version,
            )
        stmt = stmt.where(DemoHistoricalGrievance.department_id == dept.id)
    if taluka and taluka.strip():
        stmt = stmt.where(
            DemoHistoricalGrievance.broad_location_taluka.ilike(f"%{taluka.strip()}%")
        )
    if sensitive is not None:
        stmt = stmt.where(DemoHistoricalGrievance.sensitive.is_(sensitive))
    if q and q.strip():
        stmt = stmt.where(DemoHistoricalGrievance.complaint_text.ilike(f"%{q.strip()}%"))

    rows = db.scalars(
        stmt.order_by(DemoHistoricalGrievance.submission_date.desc()).limit(limit)
    ).all()
    cats = {c.id: c for c in db.scalars(select(Category)).all()}
    depts = {d.id: d for d in db.scalars(select(Department)).all()}
    items = []
    for r in rows:
        cat_obj = cats.get(r.category_id)
        dept_obj = depts.get(r.department_id)
        items.append(
            {
                "grievance_id": r.source_grievance_id,
                "category_id": cat_obj.source_category_id if cat_obj else None,
                "category_name": cat_obj.category_name if cat_obj else None,
                "department_id": dept_obj.source_department_id if dept_obj else None,
                "department_name": dept_obj.name if dept_obj else None,
                "taluka": r.broad_location_taluka,
                "locality": r.broad_location_locality,
                "submission_date": r.submission_date.isoformat(),
                "resolution_date": r.resolution_date.isoformat() if r.resolution_date else None,
                "status": r.status,
                "priority": r.priority.value,
                "sla_days": r.sla_days,
                "sensitive": r.sensitive,
                "identity_hiding": r.identity_hiding,
                "resolution_actor": r.resolution_actor,
                "ai_auto_closed": r.ai_auto_closed,
                "complaint_text": r.complaint_text,
                "resolution_text": r.resolution_text,
                "citizen_feedback": r.citizen_feedback,
                "data_origin": r.data_origin,
            }
        )
    return make_success_response(
        data={"items": items, "total": len(items), "data_origin": "SYNTHETIC_DEMO"},
        message="Historical cases loaded (synthetic demo evidence only).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.post("/officer/grievances/{public_ref}/resolution-evidence", status_code=201)
async def upload_resolution_evidence(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
    stage: Annotated[str, Query(pattern="^(RESOLUTION_BEFORE|RESOLUTION_AFTER)$")],
    file: UploadFile = File(...),  # noqa: B008
) -> dict[str, Any]:
    """Upload Before/After photo verification evidence (magic-byte checked & private)."""
    ref = sanitize_public_ref(public_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    content = await file.read()
    filename = file.filename or "verification.jpg"
    info = detect_file_kind_from_bytes(filename, content[:32])
    if len(content) > info.max_bytes:
        raise AppError(
            message="File exceeds size cap.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=413,
        )
    scan_status, q_reason = scan_bytes_for_malware(content)
    suffix = f".{filename.rsplit('.', 1)[-1].lower()}" if "." in filename else ""
    obj_key, sha256 = store_private_evidence_bytes(content, suffix)
    ev = EvidenceFile(
        grievance_id=grv.id,
        uploaded_by_type=_actor_type_for_ctx(ctx),
        uploaded_by_id=ctx.user.id,
        evidence_stage=EvidenceStage(stage),
        original_filename=filename[:255],
        storage_object_key=obj_key,
        mime_detected=info.mime_detected,
        file_kind=info.file_kind,
        size_bytes=len(content),
        sha256=sha256,
        scan_status=scan_status,
        quarantine_reason=q_reason,
        processing_status=ProcessingStatus.READY,
    )
    db.add(ev)
    db.flush()
    db.add(
        AuditEvent(
            actor_type=_actor_type_for_ctx(ctx),
            actor_id=ctx.user.id,
            action=f"UPLOAD_{stage}",
            entity_type="grievance",
            entity_id=str(grv.id),
            after_json={"evidence_id": str(ev.id), "stage": stage, "mime": info.mime_detected},
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "id": str(ev.id),
            "original_filename": ev.original_filename,
            "evidence_stage": stage,
            "scan_status": scan_status.value,
            "download_url": f"/api/v1/grievances/{grv.public_reference}/evidence/{ev.id}/content",
            "image_assessment_verified": False,
            "verification_note": (
                "Uploaded photo is NOT auto-verified — inspect visually before closure."
            ),
        },
        message="Before/after verification evidence uploaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/map-summary")
def privacy_safe_map_summary(request: Request, db: DbDep, _ctx: ScopeLeadDep) -> dict[str, Any]:
    """Aggregated taluka hotspot summary ONLY — ZERO citizen names, phones, or exact GPS!"""
    stats: dict[str, dict[str, Any]] = {}
    for grv in db.scalars(select(Grievance)).all():
        jur = db.get(Jurisdiction, grv.jurisdiction_id) if grv.jurisdiction_id else None
        area_name = jur.name if jur else "Nanded"
        bucket = stats.setdefault(
            area_name,
            {"grievance_count": 0, "open_escalations": 0, "incident_refs": set()},
        )
        bucket["grievance_count"] += 1
        esc_cnt = len(
            db.scalars(
                select(Escalation.id).where(
                    Escalation.grievance_id == grv.id,
                    Escalation.status == "OPEN",
                )
            ).all()
        )
        bucket["open_escalations"] += esc_cnt
        for lnk in db.scalars(
            select(IncidentGrievanceLink).where(
                IncidentGrievanceLink.grievance_id == grv.id,
                IncidentGrievanceLink.active.is_(True),
            )
        ).all():
            bucket["incident_refs"].add(str(lnk.incident_group_id))

    # Build full 16-taluka Nanded hotspot map payload (zero exact citizen GPS pins!)
    items: list[dict[str, Any]] = []
    seen_low: set[str] = set()
    for name, bucket in sorted(stats.items()):
        low = name.strip().lower()
        seen_low.add(low)
        lat, lng, x_pct, y_pct = _NANDED_TALUKA_HOTSPOT_COORDS.get(
            low, (19.1383, 77.3210, 42, 48)
        )
        cnt = bucket["grievance_count"]
        intensity = (
            "HOTSPOT"
            if cnt >= 10
            else ("HIGH" if cnt >= 5 else ("MEDIUM" if cnt >= 2 else "LOW"))
        )
        items.append(
            {
                "area_name": name,
                "grievance_count": cnt,
                "open_escalations": bucket["open_escalations"],
                "incident_count": len(bucket["incident_refs"]),
                "intensity": intensity,
                "lat": lat,
                "lng": lng,
                "x_pct": x_pct,
                "y_pct": y_pct,
            }
        )
    for t_low, (lat, lng, x_pct, y_pct) in sorted(_NANDED_TALUKA_HOTSPOT_COORDS.items()):
        if t_low in seen_low:
            continue
        items.append(
            {
                "area_name": t_low.title(),
                "grievance_count": 0,
                "open_escalations": 0,
                "incident_count": 0,
                "intensity": "NONE",
                "lat": lat,
                "lng": lng,
                "x_pct": x_pct,
                "y_pct": y_pct,
            }
        )

    return make_success_response(
        data={
            "items": items,
            "privacy_note": (
                "Aggregated taluka centroids only — excludes citizen identity "
                "and exact coordinates."
            ),
        },
        message="Privacy-safe GIS hotspot summary loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


class IncidentNotifyRequest(BaseModel):
    message: str = Field(min_length=5, max_length=500)


def _actor_type_for_ctx(ctx: AuthContext) -> ActorType:
    if ctx.role == RoleCode.STATE_ADMIN:
        return ActorType.STATE_ADMIN
    if ctx.role == RoleCode.DEVELOPER_MAIN_ADMIN:
        return ActorType.DEVELOPER_MAIN_ADMIN
    return ActorType.DISTRICT_MUNICIPAL_ADMIN


def _find_incident_group_for_grievance(
    db: Session, grievance_id: uuid.UUID
) -> IncidentGroup | None:
    link = db.scalar(
        select(IncidentGrievanceLink).where(
            IncidentGrievanceLink.grievance_id == grievance_id,
            IncidentGrievanceLink.active.is_(True),
        )
    )
    return db.get(IncidentGroup, link.incident_group_id) if link else None


@local_admin_router.get("/officer/duplicate-candidates")
def list_duplicate_candidates(request: Request, db: DbDep, _ctx: ScopeLeadDep) -> dict[str, Any]:
    """Staff-lead-only multi-factor duplicate cluster review list (zero silent drops)."""
    rows = list(
        db.scalars(
            select(DuplicateCandidate).order_by(DuplicateCandidate.combined_score.desc()).limit(50)
        ).all()
    )
    grv_ids = {d.source_grievance_id for d in rows} | {d.candidate_grievance_id for d in rows}
    grvs_by_id = (
        {g.id: g for g in db.scalars(select(Grievance).where(Grievance.id.in_(grv_ids))).all()}
        if grv_ids
        else {}
    )
    link_grp_by_grv: dict[uuid.UUID, uuid.UUID] = {}
    grp_by_id: dict[uuid.UUID, IncidentGroup] = {}
    if grv_ids:
        for lnk in db.scalars(
            select(IncidentGrievanceLink).where(
                IncidentGrievanceLink.grievance_id.in_(grv_ids),
                IncidentGrievanceLink.active.is_(True),
            )
        ).all():
            link_grp_by_grv.setdefault(lnk.grievance_id, lnk.incident_group_id)
        grp_ids = set(link_grp_by_grv.values())
        if grp_ids:
            grp_by_id = {
                g.id: g
                for g in db.scalars(
                    select(IncidentGroup).where(IncidentGroup.id.in_(grp_ids))
                ).all()
            }
    items = []
    for d in rows:
        src = grvs_by_id.get(d.source_grievance_id)
        cand = grvs_by_id.get(d.candidate_grievance_id)
        grp_id = link_grp_by_grv.get(d.source_grievance_id) or link_grp_by_grv.get(
            d.candidate_grievance_id
        )
        grp = grp_by_id.get(grp_id) if grp_id else None
        items.append(
            {
                "id": str(d.id),
                "source_public_reference": src.public_reference if src else None,
                "source_title": src.title if src else None,
                "source_status": src.status.value if src else None,
                "candidate_public_reference": cand.public_reference if cand else None,
                "candidate_title": cand.title if cand else None,
                "candidate_status": cand.status.value if cand else None,
                "combined_score": d.combined_score,
                "semantic_score": d.semantic_score,
                "geo_score": d.geo_score,
                "temporal_score": d.temporal_score,
                "recommendation": d.recommendation,
                "review_state": d.review_state.value,
                "incident_reference": grp.incident_reference if grp else None,
            }
        )
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Duplicate candidates loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.post("/officer/duplicate-candidates/{candidate_id}/link-incident")
def link_duplicate_to_incident(
    candidate_id: str,
    request: Request,
    db: DbDep,
    ctx: ScopeLeadDep,
) -> dict[str, Any]:
    """Group related grievances into one root IncidentGroup while preserving BOTH IDs."""
    try:
        cand_uuid = uuid.UUID(candidate_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid duplicate candidate ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    cand = db.get(DuplicateCandidate, cand_uuid)
    if cand is None:
        raise AppError(
            message="Duplicate candidate not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    src = db.get(Grievance, cand.source_grievance_id)
    peer = db.get(Grievance, cand.candidate_grievance_id)
    if src is None or peer is None:
        raise AppError(
            message="One of the linked grievances no longer exists.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )

    now = datetime.now(UTC)
    grp = _find_incident_group_for_grievance(db, src.id) or _find_incident_group_for_grievance(
        db, peer.id
    )
    created_new = False
    if grp is None:
        grp = IncidentGroup(
            incident_reference=f"INC-{now.year}-{secrets.token_hex(4).upper()}",
            title=src.title[:240],
            jurisdiction_id=src.jurisdiction_id or peer.jurisdiction_id,
            created_by=ctx.user.id,
            status="OPEN",
            created_at=now,
        )
        db.add(grp)
        db.flush()
        created_new = True

    linked_refs: list[str] = []
    for member in (src, peer):
        linked_refs.append(member.public_reference)
        exists = db.scalar(
            select(IncidentGrievanceLink).where(
                IncidentGrievanceLink.incident_group_id == grp.id,
                IncidentGrievanceLink.grievance_id == member.id,
            )
        )
        if exists is None:
            db.add(
                IncidentGrievanceLink(
                    incident_group_id=grp.id,
                    grievance_id=member.id,
                    linked_by=ctx.user.id,
                    link_reason=(
                        f"Linked via multi-factor clustering "
                        f"(score {cand.combined_score}, individual ID preserved)."
                    ),
                    active=True,
                    linked_at=now,
                )
            )
        else:
            exists.active = True

        # Zero silent drops: individual citizen notification keeping their own GRV reference!
        db.add(
            Notification(
                user_id=member.citizen_user_id,
                guest_contact_id=member.guest_contact_id,
                grievance_id=member.id,
                event_type="INCIDENT_GROUP_LINKED",
                channel=NotificationChannel.EMAIL,
                payload_safe_json={
                    "public_reference": member.public_reference,
                    "incident_reference": grp.incident_reference,
                    "note": (
                        "Your complaint remains active under its own Grievance ID and is "
                        "being tracked alongside related reports in your area."
                    ),
                },
                status="PENDING",
            )
        )

    cand.review_state = ReviewState.APPROVED
    db.add(
        AuditEvent(
            actor_type=_actor_type_for_ctx(ctx),
            actor_id=ctx.user.id,
            action="INCIDENT_GROUP_LINKED",
            entity_type="incident_group",
            entity_id=grp.incident_reference,
            after_json={
                "incident_reference": grp.incident_reference,
                "linked_public_references": linked_refs,
                "combined_score": cand.combined_score,
                "ids_preserved": True,
            },
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "incident_reference": grp.incident_reference,
            "created_new": created_new,
            "linked_public_references": linked_refs,
            "review_state": cand.review_state.value,
        },
        message="Grievances grouped into root incident (all individual IDs preserved).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.post("/officer/duplicate-candidates/{candidate_id}/dismiss")
def dismiss_duplicate_candidate(
    candidate_id: str,
    request: Request,
    db: DbDep,
    ctx: ScopeLeadDep,
) -> dict[str, Any]:
    try:
        cand_uuid = uuid.UUID(candidate_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid duplicate candidate ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    cand = db.get(DuplicateCandidate, cand_uuid)
    if cand is None:
        raise AppError(
            message="Duplicate candidate not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    cand.review_state = ReviewState.REJECTED
    db.add(
        AuditEvent(
            actor_type=_actor_type_for_ctx(ctx),
            actor_id=ctx.user.id,
            action="DUPLICATE_CANDIDATE_DISMISSED",
            entity_type="duplicate_candidate",
            entity_id=str(cand.id),
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={"id": str(cand.id), "review_state": cand.review_state.value},
        message="Duplicate candidate dismissed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.get("/officer/incidents")
def list_incident_groups(request: Request, db: DbDep, _ctx: ScopeLeadDep) -> dict[str, Any]:
    """List root IncidentGroups with every preserved individual citizen Grievance ID."""
    groups = list(
        db.scalars(
            select(IncidentGroup).order_by(IncidentGroup.created_at.desc()).limit(50)
        ).all()
    )
    grp_ids = [g.id for g in groups]
    links_by_grp: dict[uuid.UUID, list[IncidentGrievanceLink]] = {}
    member_grv_ids: set[uuid.UUID] = set()
    if grp_ids:
        for lnk in db.scalars(
            select(IncidentGrievanceLink).where(
                IncidentGrievanceLink.incident_group_id.in_(grp_ids),
                IncidentGrievanceLink.active.is_(True),
            )
        ).all():
            links_by_grp.setdefault(lnk.incident_group_id, []).append(lnk)
            member_grv_ids.add(lnk.grievance_id)
    grvs_by_id = (
        {
            g.id: g
            for g in db.scalars(select(Grievance).where(Grievance.id.in_(member_grv_ids))).all()
        }
        if member_grv_ids
        else {}
    )
    dept_ids = {g.department_id for g in grvs_by_id.values() if g.department_id}
    depts_by_id = (
        {d.id: d for d in db.scalars(select(Department).where(Department.id.in_(dept_ids))).all()}
        if dept_ids
        else {}
    )
    items = []
    for grp in groups:
        links = links_by_grp.get(grp.id, [])
        members = []
        for lnk in links:
            g = grvs_by_id.get(lnk.grievance_id)
            if g is None:
                continue
            dept = depts_by_id.get(g.department_id) if g.department_id else None
            members.append(
                {
                    "public_reference": g.public_reference,
                    "title": g.title,
                    "status": g.status.value,
                    "priority": g.priority.value,
                    "department_name": dept.name if dept else "Assigned Department",
                }
            )
        items.append(
            {
                "id": str(grp.id),
                "incident_reference": grp.incident_reference,
                "title": grp.title,
                "status": grp.status,
                "linked_count": len(members),
                "members": members,
                "created_at": ensure_utc(grp.created_at).isoformat(),  # type: ignore[union-attr]
            }
        )
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Root incident groups loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.post("/officer/incidents/{incident_ref}/notify")
def notify_incident_group_citizens(
    incident_ref: str,
    payload: IncidentNotifyRequest,
    request: Request,
    db: DbDep,
    ctx: ScopeLeadDep,
) -> dict[str, Any]:
    """Fan out an individual update notification to EVERY citizen in an IncidentGroup."""
    clean_ref = sanitize_public_ref(incident_ref)
    grp = db.scalar(select(IncidentGroup).where(IncidentGroup.incident_reference == clean_ref))
    if grp is None:
        raise AppError(
            message="Incident group not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    links = db.scalars(
        select(IncidentGrievanceLink).where(
            IncidentGrievanceLink.incident_group_id == grp.id,
            IncidentGrievanceLink.active.is_(True),
        )
    ).all()
    notified_refs: list[str] = []
    clean_msg = payload.message.strip()
    link_grv_ids = [lnk.grievance_id for lnk in links]
    grvs_by_id = (
        {
            g.id: g
            for g in db.scalars(select(Grievance).where(Grievance.id.in_(link_grv_ids))).all()
        }
        if link_grv_ids
        else {}
    )
    for lnk in links:
        g = grvs_by_id.get(lnk.grievance_id)
        if g is None:
            continue
        notified_refs.append(g.public_reference)
        db.add(
            GrievanceStatusHistory(
                grievance_id=g.id,
                from_status=g.status,
                to_status=g.status,
                actor_type=_actor_type_for_ctx(ctx),
                actor_id=ctx.user.id,
                reason_code="INCIDENT_UPDATE_SHARED",
                reason_text=clean_msg,
            )
        )
        db.add(
            Notification(
                user_id=g.citizen_user_id,
                guest_contact_id=g.guest_contact_id,
                grievance_id=g.id,
                event_type="INCIDENT_BROADCAST_UPDATE",
                channel=NotificationChannel.EMAIL,
                payload_safe_json={
                    "public_reference": g.public_reference,
                    "incident_reference": grp.incident_reference,
                    "message": clean_msg,
                },
                status="PENDING",
            )
        )
    db.add(
        AuditEvent(
            actor_type=_actor_type_for_ctx(ctx),
            actor_id=ctx.user.id,
            action="INCIDENT_GROUP_NOTIFIED",
            entity_type="incident_group",
            entity_id=grp.incident_reference,
            after_json={"notified_references": notified_refs, "count": len(notified_refs)},
            reason=clean_msg,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "incident_reference": grp.incident_reference,
            "notified_count": len(notified_refs),
            "notified_references": notified_refs,
        },
        message=f"Individual update queued for {len(notified_refs)} grievance(s).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@local_admin_router.post("/grievances/{public_ref}/work-order")
def dispatch_manual_work_order(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    """Dispatch department WorkOrder / workflow webhook (live n8n/Zapier or mock)."""
    from app.services.tool_dispatch_service import dispatch_workflow_webhook

    ref = sanitize_public_ref(public_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    dept = db.get(Department, grv.department_id) if grv.department_id else None
    if dept is None:
        raise AppError(
            message="Grievance has no assigned department yet.",
            error_code=ErrorCode.POLICY_CONFLICT,
            status_code=409,
        )
    res = dispatch_workflow_webhook(
        db,
        grv=grv,
        department=dept,
        action_type="STAFF_MANUAL_WEBHOOK_DISPATCH",
        correlation_id=_cid(request),
        actor_type=_actor_type_for_ctx(ctx),
        actor_user_id=ctx.user.id,
    )
    db.commit()
    return make_success_response(
        data=res,
        message=(
            "Live webhook dispatched."
            if not res["mock_mode"] and res["status"] == "DISPATCHED"
            else "Simulated mock department webhook logged (WorkOrder created)."
        ),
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
