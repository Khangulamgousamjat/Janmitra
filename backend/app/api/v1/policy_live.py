"""Extension 01 (HackFusion 4.0) FastAPI Router: Live Policy & Schema Changes.

Purely additive routes — zero modifications to any existing endpoint contract.
"""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_auth, require_permissions
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.enums import ActorType, RoleCode
from app.db.session import get_db
from app.models.grievance import Grievance
from app.schemas.policy_live import (
    ApplyBundleRequest,
    SubmitDynamicAnswersRequest,
    ValidateBundleRequest,
    VerifyCasesRequest,
)
from app.services import policy_live_service as svc

policy_live_router = APIRouter(tags=["policy_live"])

DbDep = Annotated[Session, Depends(get_db)]
PolicyAdminDep = Annotated[AuthContext, Depends(require_permissions("policy.config.manage"))]
AuthDep = Annotated[AuthContext, Depends(require_auth)]


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


def _actor_type_for_ctx(ctx: AuthContext) -> ActorType:
    if ctx.role == RoleCode.DEVELOPER_MAIN_ADMIN:
        return ActorType.DEVELOPER_MAIN_ADMIN
    if ctx.role == RoleCode.STATE_ADMIN:
        return ActorType.STATE_ADMIN
    if ctx.role == RoleCode.DISTRICT_MUNICIPAL_ADMIN:
        return ActorType.DISTRICT_MUNICIPAL_ADMIN
    return ActorType.CITIZEN


def _assert_case_access(db: Session, public_ref: str, ctx: AuthContext) -> None:
    from sqlalchemy import select

    ref = public_ref.strip().upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(
            message="Grievance not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    if ctx.role == RoleCode.CITIZEN and grv.citizen_user_id != ctx.user.id:
        raise AppError(
            message="You do not have permission to access this grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )


@policy_live_router.get("/policy/active")
def get_active_policy(
    request: Request,
    db: DbDep,
    category_id: Annotated[str | None, Query(max_length=40)] = None,
    taluka: Annotated[str | None, Query(max_length=120)] = None,
) -> dict[str, Any]:
    """Live active bundle, dynamic schema fields, and optional (category_id, taluka) resolver."""
    data = svc.get_active_policy_payload(db, category_id=category_id, taluka=taluka)
    return make_success_response(
        data=data,
        message=f"Active policy bundle ({data['active_version']}) loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@policy_live_router.get("/policy/versions")
def list_policy_versions(
    request: Request,
    db: DbDep,
    _ctx: PolicyAdminDep,
) -> dict[str, Any]:
    """Version timeline, available mock packs (V2-V4, invalid_V3), and rejection audit log."""
    data = svc.list_policy_versions_and_rejections(db)
    return make_success_response(
        data=data,
        message="Policy version history loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@policy_live_router.get("/policy/rejections")
def list_policy_rejections(
    request: Request,
    db: DbDep,
    _ctx: PolicyAdminDep,
) -> dict[str, Any]:
    data = svc.list_policy_versions_and_rejections(db)
    return make_success_response(
        data={"active_version": data["active_version"], "items": data["rejections"]},
        message="Policy rejection audit loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@policy_live_router.post("/policy/bundles/validate")
def validate_policy_bundle(
    payload: ValidateBundleRequest,
    request: Request,
    db: DbDep,
    ctx: PolicyAdminDep,
) -> JSONResponse:
    """Dry-run validate a candidate policy & schema pack (zero live mutation)."""
    custom = payload.custom_csvs.model_dump() if payload.custom_csvs else None
    src = svc.load_bundle_source(
        version_tag=payload.version_tag,
        invalid_override_file=payload.invalid_override_file,
        custom_csvs=custom,
    )
    parsed = svc.validate_bundle_source(db, src)
    rejection_id: str | None = None
    active = svc.get_active_bundle(db)
    kept_active = active.version_tag if active else "V1"

    if not parsed.valid and payload.record_rejection:
        rej = svc.record_bundle_rejection(
            db,
            src=src,
            parsed=parsed,
            actor_user_id=ctx.user.id,
            correlation_id=_cid(request),
        )
        rejection_id = str(rej.id)

    body = {
        "valid": parsed.valid,
        "version_tag": src.version_tag,
        "override_label": src.override_label,
        "bundle_checksum": src.bundle_checksum,
        "file_checksums": src.file_checksums,
        "kept_active_version": kept_active,
        "rejection_id": rejection_id,
        "error_count": len(parsed.errors),
        "errors": parsed.errors,
        "diff_summary": parsed.diff_summary,
    }
    return JSONResponse(
        status_code=200,
        content=make_success_response(
            data=body,
            message=(
                f"Policy bundle {src.override_label or src.version_tag} passed validation."
                if parsed.valid
                else (
                    f"Validation failed with {len(parsed.errors)} error(s). "
                    f"Active rules ({kept_active}) were kept unchanged."
                )
            ),
            correlation_id=_cid(request),
            schema_version=get_settings().schema_version,
        ),
    )


@policy_live_router.post("/policy/bundles/apply")
def apply_policy_bundle(
    payload: ApplyBundleRequest,
    request: Request,
    db: DbDep,
    ctx: PolicyAdminDep,
) -> dict[str, Any]:
    """Validate strictly, apply atomically live (no restart), and migrate open cases idempotently."""
    custom = payload.custom_csvs.model_dump() if payload.custom_csvs else None
    src = svc.load_bundle_source(
        version_tag=payload.version_tag,
        invalid_override_file=payload.invalid_override_file,
        custom_csvs=custom,
    )
    result = svc.apply_policy_bundle_live(
        db,
        src=src,
        actor_user_id=ctx.user.id,
        correlation_id=_cid(request),
        notes=payload.notes,
        allow_out_of_order=payload.allow_out_of_order,
    )
    return make_success_response(
        data=result,
        message=result["message"],
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@policy_live_router.post("/policy/bundles/verify-cases")
def verify_policy_cases(
    payload: VerifyCasesRequest,
    request: Request,
    _ctx: PolicyAdminDep,
) -> dict[str, Any]:
    """Read-only batch verifier across all 8,000 policy_cases.csv rows for V2, V3, or V4."""
    result = svc.verify_policy_cases_batch(
        version_tag=payload.version_tag,
        state_filter=payload.state_filter,
        only_issues=payload.only_issues,
        category_id=payload.category_id,
        page=payload.page,
        page_size=payload.page_size,
    )
    return make_success_response(
        data=result,
        message=(
            f"Verified {result['summary']['total_cases']} case(s) against "
            f"policy bundle {result['version_tag']}."
        ),
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@policy_live_router.get("/policy/grievances/{public_ref}/requirements")
def get_case_policy_requirements(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: AuthDep,
) -> dict[str, Any]:
    """Live effective department, deadline, answers, and ONLY missing/invalid follow-up fields."""
    _assert_case_access(db, public_ref, ctx)
    data = svc.get_grievance_policy_requirements(db, public_reference=public_ref)
    return make_success_response(
        data=data,
        message="Live policy requirements loaded for grievance.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@policy_live_router.post("/policy/grievances/{public_ref}/answers")
def submit_case_dynamic_answers(
    public_ref: str,
    payload: SubmitDynamicAnswersRequest,
    request: Request,
    db: DbDep,
    ctx: AuthDep,
) -> dict[str, Any]:
    """Submit ONLY missing/invalid follow-up answers without restarting the grievance."""
    _assert_case_access(db, public_ref, ctx)
    data = svc.submit_grievance_dynamic_answers(
        db,
        public_reference=public_ref,
        answers=payload.answers,
        actor_user_id=ctx.user.id,
        actor_type=_actor_type_for_ctx(ctx),
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Follow-up details saved. Case ID, history, and SLA remain intact.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
