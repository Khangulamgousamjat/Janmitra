"""Phase 7A FastAPI routes: public tracking, dashboard, 30-min edit/withdraw, feedback & exports."""

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Header, Query, Request
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, get_optional_auth, require_auth
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.session import get_db
from app.schemas.citizen import (
    ClarificationReplyRequest,
    DisputeRequest,
    EditGrievanceRequest,
    ExportGrievancesRequest,
    FeedbackRequest,
    LinkGuestGrievanceRequest,
    UpdateProfileRequest,
    WithdrawGrievanceRequest,
)
from app.services import citizen_service

citizen_router = APIRouter(tags=["citizen"])

DbDep = Annotated[Session, Depends(get_db)]
AuthDep = Annotated[AuthContext, Depends(require_auth)]
OptAuthDep = Annotated[AuthContext | None, Depends(get_optional_auth)]


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


@citizen_router.get("/grievances/{public_ref}/public-status")
def public_status(public_ref: str, request: Request, db: DbDep) -> dict[str, Any]:
    data = citizen_service.get_public_status(db, public_ref)
    return make_success_response(
        data=data,
        message="Public grievance status loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.get("/me")
def get_my_profile(request: Request, ctx: AuthDep) -> dict[str, Any]:
    return make_success_response(
        data={
            "id": str(ctx.user.id),
            "display_name": ctx.user.display_name,
            "email": ctx.user.email_normalized,
            "mobile_e164": ctx.user.mobile_e164,
            "preferred_language": ctx.user.preferred_language,
            "email_verified": ctx.user.email_verified_at is not None,
        },
        message="Profile loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.patch("/me")
def patch_my_profile(
    payload: UpdateProfileRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = citizen_service.update_citizen_profile(
        db,
        user=ctx.user,
        display_name=payload.display_name,
        preferred_language=payload.preferred_language,
    )
    return make_success_response(
        data=data,
        message="Profile updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.get("/me/grievances")
def list_my_grievances(
    request: Request,
    ctx: AuthDep,
    db: DbDep,
    status: Annotated[str | None, Query()] = None,
    search: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=50)] = 10,
) -> dict[str, Any]:
    data = citizen_service.list_citizen_grievances(
        db,
        user=ctx.user,
        status_filter=status,
        search=search,
        page=page,
        page_size=page_size,
    )
    return make_success_response(
        data=data,
        message="Citizen grievances loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.post("/grievances/exports")
def export_my_grievances(
    payload: ExportGrievancesRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = citizen_service.build_export_report(
        db,
        user=ctx.user,
        public_references=payload.public_references,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Export report generated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.post("/grievances/link-guest")
def link_guest(
    payload: LinkGuestGrievanceRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = citizen_service.link_guest_grievance(
        db,
        user=ctx.user,
        raw_ref=payload.public_reference,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Guest grievance linked to your account.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.get("/grievances/{public_ref}")
def get_my_grievance(public_ref: str, request: Request, ctx: AuthDep, db: DbDep) -> dict[str, Any]:
    data = citizen_service.get_citizen_grievance_detail(db, user=ctx.user, raw_ref=public_ref)
    return make_success_response(
        data=data,
        message="Grievance detail loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.patch("/grievances/{public_ref}")
def edit_my_grievance(
    public_ref: str,
    payload: EditGrievanceRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = citizen_service.edit_citizen_grievance(
        db,
        user=ctx.user,
        raw_ref=public_ref,
        title=payload.title,
        description=payload.description,
        expected_version=payload.expected_version,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Grievance updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.post("/grievances/{public_ref}/withdraw")
def withdraw_my_grievance(
    public_ref: str,
    payload: WithdrawGrievanceRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = citizen_service.withdraw_citizen_grievance(
        db,
        user=ctx.user,
        raw_ref=public_ref,
        reason=payload.reason,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Grievance withdrawn.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.post("/grievances/{public_ref}/feedback")
def post_feedback(
    public_ref: str,
    payload: FeedbackRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = citizen_service.submit_citizen_feedback(
        db,
        user=ctx.user,
        raw_ref=public_ref,
        rating=payload.rating,
        comment=payload.comment,
    )
    return make_success_response(
        data=data,
        message="Thank you for your feedback.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.post("/grievances/{public_ref}/disputes")
def post_demo_dispute(
    public_ref: str,
    payload: DisputeRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = citizen_service.create_demo_dispute(
        db,
        user=ctx.user,
        raw_ref=public_ref,
        reason_text=payload.reason_text,
    )
    return make_success_response(
        data=data,
        message="Dispute recorded (demo profile).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@citizen_router.post("/clarifications/{request_id}/response")
def reply_clarification(
    request_id: str,
    payload: ClarificationReplyRequest,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    x_clarification_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    try:
        parsed_id = uuid.UUID(request_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid clarification ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    data = citizen_service.respond_to_clarification(
        db,
        request_id=parsed_id,
        user=ctx.user if ctx else None,
        clarification_token=x_clarification_token,
        response_text=payload.response_text,
        language=payload.language,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Clarification response recorded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
