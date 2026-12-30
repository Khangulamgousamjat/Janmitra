"""Phase 8A FastAPI routes: Staff-only 8-node AI pipeline & Agent Observability (`ADM-09`)."""

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.agents.pipeline import (
    execute_eight_node_pipeline,
    get_agent_run_detail,
    get_agent_run_details_batch,
)
from app.api.deps import AuthContext, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import ActorType, RoleCode
from app.db.session import get_db
from app.models.ai import AiRun
from app.models.governance import AuditEvent
from app.models.grievance import Grievance
from app.models.identity import Department
from app.models.reference import Category, DemoHistoricalGrievance
from app.services.citizen_service import sanitize_public_ref

agents_router = APIRouter(prefix="/agents", tags=["agents"])

DbDep = Annotated[Session, Depends(get_db)]
StaffAuthDep = Annotated[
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


@agents_router.get("/status")
def agent_status(request: Request, _ctx: StaffAuthDep) -> dict[str, Any]:
    settings = get_settings()
    gemini_ready = bool(settings.gemini_api_key)
    openai_ready = bool(settings.openai_api_key)
    active_provider = (
        "gemini" if gemini_ready else ("openai" if openai_ready else "deterministic_fallback")
    )
    active_model = (
        (settings.gemini_model or "gemini-2.5-flash")
        if gemini_ready
        else ((settings.openai_model or "gpt-4o-mini") if openai_ready else "rule-engine-v1")
    )
    return make_success_response(
        data={
            "workflow_version": "janmitra-8node-state-pipeline-v2",
            "llm_provider": active_provider,
            "llm_model": active_model,
            "gemini_configured": gemini_ready,
            "openai_configured": openai_ready,
            "autonomous_actions_enabled": settings.ai_autonomous_actions_enabled,
            "semantic_embeddings_configured": bool(gemini_ready or openai_ready),
            "observability_configured": settings.observability_configured,
            "observability_message": (
                "Langfuse connected."
                if settings.observability_configured
                else "Observability not configured"
            ),
        },
        message="Agent runtime status loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@agents_router.get("/data-assets")
def get_hosted_data_assets(request: Request, db: DbDep, _ctx: StaffAuthDep) -> dict[str, Any]:
    """Inventory of mock backend datasets, agent CRUD endpoints & AI_SYSTEM audit spec."""
    counts = db.execute(
        select(
            select(func.count(Category.id)).scalar_subquery(),
            select(func.count(DemoHistoricalGrievance.id)).scalar_subquery(),
            select(func.count(Department.id)).scalar_subquery(),
            select(func.count(Grievance.id)).scalar_subquery(),
            select(func.count(AiRun.id)).scalar_subquery(),
            select(func.count(AuditEvent.id))
            .where(AuditEvent.actor_type == ActorType.AI_SYSTEM)
            .scalar_subquery(),
        )
    ).one()
    return make_success_response(
        data={
            "cms_provided": False,
            "backend_hosted": True,
            "data_origin": "SYNTHETIC_DEMO",
            "assets": {
                "grievance_category_master": {
                    "rows": int(counts[0] or 0),
                    "public_endpoint": "/api/v1/public/categories",
                    "staff_endpoint": "/api/v1/officer/categories",
                },
                "mock_grievance_history": {
                    "rows": int(counts[1] or 0),
                    "staff_endpoint": "/api/v1/officer/history",
                },
                "department_directory": {
                    "rows": int(counts[2] or 0),
                    "public_endpoint": "/api/v1/public/departments",
                    "staff_endpoint": "/api/v1/officer/departments",
                },
            },
            "runtime_counts": {
                "live_grievances": int(counts[3] or 0),
                "ai_runs": int(counts[4] or 0),
                "ai_system_audit_events": int(counts[5] or 0),
            },
            "agent_interaction_endpoints": {
                "read_categories": "GET /api/v1/officer/categories",
                "read_departments": "GET /api/v1/officer/departments",
                "read_history": "GET /api/v1/officer/history",
                "write_grievance": "POST /api/v1/grievances",
                "run_agent_pipeline": "POST /api/v1/agents/grievances/{ref}/run",
                "update_status_or_assignment": "POST /api/v1/grievances/{ref}/actions",
                "read_audit_logs": "GET /api/v1/admin/main/audit-logs?actor_type=AI_SYSTEM",
            },
            "audit_actor_spec": {
                "actor": "AI_SYSTEM",
                "required_fields": ["actor", "model", "confidence", "timestamp", "reasoning"],
            },
        },
        message="Mock backend data assets & agent interaction contract loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@agents_router.post("/grievances/{public_ref}/run")
def run_pipeline_for_grievance(
    public_ref: str,
    request: Request,
    db: DbDep,
    _ctx: StaffAuthDep,
) -> dict[str, Any]:
    ref = sanitize_public_ref(public_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    detail = execute_eight_node_pipeline(db, grv=grv, correlation_id=_cid(request))
    return make_success_response(
        data=detail,
        message="8-node AI pipeline executed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@agents_router.get("/runs")
def list_agent_runs(
    request: Request,
    db: DbDep,
    _ctx: StaffAuthDep,
    include_details: Annotated[bool, Query()] = False,
) -> dict[str, Any]:
    rows = list(db.scalars(select(AiRun).order_by(AiRun.started_at.desc()).limit(25)).all())
    grv_ids = list({r.grievance_id for r in rows if r.grievance_id})
    grvs_by_id = (
        {
            g.id: g
            for g in db.scalars(select(Grievance).where(Grievance.id.in_(grv_ids))).all()
        }
        if grv_ids
        else {}
    )
    details_by_id = (
        get_agent_run_details_batch(db, rows, grvs_by_id=grvs_by_id)
        if include_details
        else {}
    )
    items = []
    for r in rows:
        grv = grvs_by_id.get(r.grievance_id) if r.grievance_id else None
        entry: dict[str, Any] = {
            "id": str(r.id),
            "grievance_public_reference": grv.public_reference if grv else None,
            "workflow_version": r.workflow_version,
            "provider": r.provider,
            "status": r.status,
            "started_at": ensure_utc(r.started_at).isoformat(),  # type: ignore[union-attr]
        }
        if include_details and r.id in details_by_id:
            entry["detail"] = details_by_id[r.id]
        items.append(entry)
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Agent runs loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@agents_router.get("/runs/{run_id}")
def get_agent_run(run_id: str, request: Request, db: DbDep, _ctx: StaffAuthDep) -> dict[str, Any]:
    try:
        parsed_id = uuid.UUID(run_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid run ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    try:
        detail = get_agent_run_detail(db, parsed_id)
    except ValueError as exc:
        raise AppError(
            message="AI run not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        ) from exc
    return make_success_response(
        data=detail,
        message="Agent run trace loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
