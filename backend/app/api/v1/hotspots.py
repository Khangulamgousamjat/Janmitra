"""Extension 06 (HackFusion 4.0) FastAPI Router: Recurring Hotspots & Possible Root Causes."""

from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.enums import RoleCode
from app.db.session import get_db
from app.services import hotspot_service as svc

hotspots_router = APIRouter(tags=["hotspots"])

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


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


class HotspotReviewRequest(BaseModel):
    decision: str = Field(..., pattern="^(INSPECTION_APPROVED|DISMISSED)$")
    reason: str = Field(..., min_length=5, max_length=1000)


@hotspots_router.get("/hotspots/analysis")
def get_hotspot_analysis(
    request: Request,
    db: DbDep,
    _ctx: StaffDep,
    taluka: Annotated[str | None, Query(max_length=120)] = None,
    include_historical: Annotated[bool, Query()] = True,
) -> dict[str, Any]:
    """Analyze recurring hotspots vs single-incident bursts across live & historical cases (zero PII)."""
    data = svc.analyze_hotspots_from_db(
        db,
        taluka_filter=taluka,
        include_historical=include_historical,
        persist_proposals=True,
    )
    return make_success_response(
        data=data,
        message="Recurring hotspot and root-cause analysis completed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@hotspots_router.post("/hotspots/demo-compare")
def demo_compare_hotspots(
    request: Request,
    _ctx: StaffDep,
) -> dict[str, Any]:
    """Exact Demo Check: compare 4 reports of 1 leak (2 days) vs separate leaks months apart."""
    data = svc.run_hotspot_demo_comparison()
    return make_success_response(
        data=data,
        message="Comparison complete: only repeated episodes over time indicate a recurring hotspot.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@hotspots_router.post("/hotspots/{analysis_id}/review")
def review_hotspot_proposal(
    analysis_id: str,
    payload: HotspotReviewRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    try:
        aid = uuid.UUID(analysis_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid hotspot analysis ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    data = svc.review_hotspot_inspection(
        db,
        analysis_id=aid,
        decision=payload.decision,
        reason=payload.reason,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=f"Preventive inspection proposal marked {payload.decision}.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
