"""Phase 6A FastAPI routes: Intake, Drafts, Evidence Uploads (10/3/3 Guest+Citizen), Submit."""

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Header, Request, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, get_optional_auth, require_auth
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.session import get_db
from app.schemas.intake import (
    CreateDraftRequest,
    SubmitGrievanceRequest,
    UpdateDraftRequest,
)
from app.services import intake_service
from app.services.storage_service import MAX_VIDEO_BYTES

intake_router = APIRouter(tags=["intake"])

DbDep = Annotated[Session, Depends(get_db)]
OptAuthDep = Annotated[AuthContext | None, Depends(get_optional_auth)]
AuthDep = Annotated[AuthContext, Depends(require_auth)]


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


def _parse_uuid(raw: str, label: str = "ID") -> uuid.UUID:
    try:
        return uuid.UUID(raw)
    except ValueError as exc:
        raise AppError(
            message=f"Invalid {label}.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc


@intake_router.post("/intake/transcribe")
def transcribe_voice(request: Request) -> JSONResponse:
    """Honest Whisper adapter endpoint — falls back cleanly when unconfigured."""
    settings = get_settings()
    if not settings.openai_api_key:
        return JSONResponse(
            status_code=503,
            content={
                "status": "error",
                "message": (
                    "Voice transcription service is not configured yet. "
                    "Please type your complaint below."
                ),
                "data": None,
                "error_code": ErrorCode.UNAVAILABLE_DEPENDENCY,
                "metadata": {
                    "correlation_id": _cid(request),
                    "schema_version": settings.schema_version,
                },
            },
        )
    raise AppError(
        message="Audio upload pipeline not yet active on this profile.",
        error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
        status_code=503,
    )


@intake_router.post("/grievances/drafts", status_code=201)
def create_draft(
    payload: CreateDraftRequest,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
) -> dict[str, Any]:
    data = intake_service.create_draft(
        db,
        user=ctx.user if ctx else None,
        locale=payload.locale,
        guest_email=payload.guest_email,
        guest_mobile=payload.guest_mobile,
        payload=payload.payload,
    )
    return make_success_response(
        data=data,
        message="Draft created (no Grievance ID or SLA started yet).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.get("/grievances/drafts")
def list_my_drafts(request: Request, db: DbDep, ctx: AuthDep) -> dict[str, Any]:
    items = intake_service.list_citizen_drafts(db, user=ctx.user)
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Drafts loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.get("/grievances/drafts/{draft_id}")
def get_draft(
    draft_id: str,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    data = intake_service.get_draft(
        db,
        draft_id=_parse_uuid(draft_id, "draft ID"),
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
    )
    return make_success_response(
        data=data,
        message="Draft loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.patch("/grievances/drafts/{draft_id}")
def update_draft(
    draft_id: str,
    payload: UpdateDraftRequest,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    data = intake_service.update_draft(
        db,
        draft_id=_parse_uuid(draft_id, "draft ID"),
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
        locale=payload.locale,
        payload=payload.payload,
    )
    return make_success_response(
        data=data,
        message="Draft updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.delete("/grievances/drafts/{draft_id}")
def delete_draft(
    draft_id: str,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    data = intake_service.delete_draft(
        db,
        draft_id=_parse_uuid(draft_id, "draft ID"),
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
    )
    return make_success_response(
        data=data,
        message="Draft deleted.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.post("/grievances/drafts/{draft_id}/analyse")
def analyse_draft(
    draft_id: str,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    data = intake_service.analyse_draft_advisory(
        db,
        draft_id=_parse_uuid(draft_id, "draft ID"),
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
    )
    return make_success_response(
        data=data,
        message="Advisory draft analysis ready.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.post("/grievances/drafts/{draft_id}/uploads", status_code=201)
async def upload_evidence(
    draft_id: str,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    file: Annotated[UploadFile, File(...)],
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    # Bounded stream read prevents OOM attacks from oversized uploads (max 50 MB video cap)
    content = await file.read(MAX_VIDEO_BYTES + 1)
    if len(content) > MAX_VIDEO_BYTES:
        raise AppError(
            message="File exceeds the maximum allowed upload size (50 MB).",
            error_code=ErrorCode.FILE_TOO_LARGE,
            status_code=413,
        )
    data = intake_service.upload_draft_evidence(
        db,
        draft_id=_parse_uuid(draft_id, "draft ID"),
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
        original_filename=file.filename or "upload",
        content=content,
    )
    return make_success_response(
        data=data,
        message="Evidence uploaded and scanned.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.get("/grievances/drafts/{draft_id}/uploads")
def list_uploads(
    draft_id: str,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    d_uuid = _parse_uuid(draft_id, "draft ID")
    intake_service.get_draft(
        db,
        draft_id=d_uuid,
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
    )
    items = intake_service.list_draft_uploads(db, draft_id=d_uuid)
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Uploads loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.delete("/grievances/drafts/{draft_id}/uploads/{file_id}")
def delete_upload(
    draft_id: str,
    file_id: str,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> dict[str, Any]:
    data = intake_service.delete_draft_upload(
        db,
        draft_id=_parse_uuid(draft_id, "draft ID"),
        file_id=_parse_uuid(file_id, "file ID"),
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
    )
    return make_success_response(
        data=data,
        message="Attachment removed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@intake_router.post("/grievances")
def submit_grievance(
    payload: SubmitGrievanceRequest,
    request: Request,
    db: DbDep,
    ctx: OptAuthDep,
    idempotency_key: Annotated[str | None, Header()] = None,
    x_guest_draft_token: Annotated[str | None, Header()] = None,
) -> JSONResponse:
    if not idempotency_key:
        raise AppError(
            message="Idempotency-Key header is required.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    receipt, status_code = intake_service.submit_grievance_atomic(
        db,
        idempotency_key=idempotency_key,
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
        req_data=payload.model_dump(),
        correlation_id=_cid(request),
    )
    return JSONResponse(
        status_code=status_code,
        content=make_success_response(
            data=receipt,
            message="Grievance submitted successfully.",
            correlation_id=_cid(request),
            schema_version=get_settings().schema_version,
        ),
    )
