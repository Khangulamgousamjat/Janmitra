"""Phase 6A FastAPI routes: Intake, Drafts, Evidence Uploads (10/3/3 Guest+Citizen), Submit."""

import json
import urllib.error
import urllib.request
import uuid
from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Header, Request, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.agents.utils import detect_language_script
from app.api.deps import AuthContext, get_optional_auth, require_auth
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.session import get_db
from app.schemas.intake import (
    CreateDraftRequest,
    StructureIntakeRequest,
    SubmitGrievanceRequest,
    UpdateDraftRequest,
)
from app.services import intake_service
from app.services.captcha_service import verify_captcha_if_enabled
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


_MAX_AUDIO_BYTES = 15 * 1024 * 1024


def _build_whisper_multipart(
    audio_bytes: bytes,
    filename: str,
    content_type: str,
    language: str | None,
    model_name: str = "whisper-1",
) -> tuple[bytes, str]:
    boundary = f"----JanMitraWhisper{uuid.uuid4().hex}"
    parts: list[bytes] = []

    def _add_field(name: str, value: str) -> None:
        parts.append(
            f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n'
            f"{value}\r\n".encode()
        )

    _add_field("model", model_name)
    if language in {"en", "hi", "mr"}:
        _add_field("language", language)
    if language == "mr":
        _add_field("prompt", "कृपया अचूक मराठी देवनागरी लिपीत लिहा.")
    elif language == "hi":
        _add_field("prompt", "कृपया सटीक हिंदी देवनागरी लिपि में लिखें।")

    safe_name = (filename or "voice-note.webm").replace('"', "").replace("\r", "").replace("\n", "")
    safe_ct = (content_type or "audio/webm").replace("\r", "").replace("\n", "")
    parts.append(
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{safe_name}"\r\n'
        f"Content-Type: {safe_ct}\r\n\r\n".encode()
        + audio_bytes
        + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


@intake_router.post("/intake/transcribe")
async def transcribe_voice(
    request: Request,
    audio: Annotated[UploadFile | None, File()] = None,
    file: Annotated[UploadFile | None, File()] = None,
    language: Annotated[str | None, Form()] = None,
) -> JSONResponse:
    """Free Groq Whisper primary (whisper-large-v3-turbo) with OpenAI Whisper fallback."""
    settings = get_settings()
    use_groq = bool(settings.groq_api_key)
    api_key = settings.groq_api_key if use_groq else settings.openai_api_key
    if not api_key:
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

    upload = audio or file
    if upload is None:
        raise AppError(
            message="Please record or attach an audio file to transcribe.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    raw = await upload.read(_MAX_AUDIO_BYTES + 1)
    if not raw:
        raise AppError(
            message="Recorded audio is empty. Please speak clearly and try again.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if len(raw) > _MAX_AUDIO_BYTES:
        raise AppError(
            message="Audio file exceeds the 15 MB limit.",
            error_code=ErrorCode.FILE_TOO_LARGE,
            status_code=413,
        )

    model_name = settings.groq_whisper_model if use_groq else "whisper-1"
    endpoint = (
        "https://api.groq.com/openai/v1/audio/transcriptions"
        if use_groq
        else "https://api.openai.com/v1/audio/transcriptions"
    )
    provider_label = "groq_whisper" if use_groq else "openai_whisper"

    body, ctype = _build_whisper_multipart(
        raw,
        upload.filename or "voice-note.webm",
        upload.content_type or "audio/webm",
        (language or "").strip().lower() or None,
        model_name=model_name,
    )
    req = urllib.request.Request(
        endpoint,
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": ctype,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="ignore")[:240]
        if exc.code in {401, 403, 429} or "quota" in detail.lower():
            raise AppError(
                message=(
                    "Server voice transcription quota unavailable. "
                    "Use live mic dictation or type your complaint below."
                ),
                error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
                status_code=503,
            ) from exc
        raise AppError(
            message="Voice transcription failed. Please retry or type your complaint.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=502,
        ) from exc
    except Exception as exc:
        raise AppError(
            message="Voice transcription service unreachable. Please type your complaint below.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc

    transcript = str(payload.get("text") or "").strip()
    detected_language = detect_language_script(
        transcript,
        declared=(language or "").strip().lower() or "en",
    )
    return JSONResponse(
        status_code=200,
        content=make_success_response(
            data={
                "transcript": transcript,
                "provider": provider_label,
                "detected_language": detected_language,
            },
            message="Voice note transcribed.",
            correlation_id=_cid(request),
            schema_version=settings.schema_version,
        ),
    )


@intake_router.post("/intake/structure")
def structure_intake(
    payload: StructureIntakeRequest,
    request: Request,
    db: DbDep,
) -> dict[str, Any]:
    """Convert raw colloquial voice/text complaint (EN/HI/MR) into structured draft fields."""
    data = intake_service.structure_conversational_complaint(
        db,
        raw_text=payload.raw_text,
        explicit_locale=payload.language,
        existing_taluka_code=payload.taluka_code,
        existing_address=payload.address,
        existing_landmark=payload.landmark,
        has_gps=payload.has_gps,
        has_evidence=payload.has_evidence,
    )
    return make_success_response(
        data=data,
        message="Structured draft extracted (advisory — please confirm before submitting).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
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
    background_tasks: BackgroundTasks,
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
    # Require CAPTCHA on unauthenticated Guest submission when enabled (zero login blockage!).
    if ctx is None:
        verify_captcha_if_enabled(request, action="guest_submit")
    # In production, run AI pipeline & receipt email in BackgroundTasks for sub-second response.
    defer_side_effects = get_db not in request.app.dependency_overrides
    receipt, status_code = intake_service.submit_grievance_atomic(
        db,
        idempotency_key=idempotency_key,
        user=ctx.user if ctx else None,
        guest_draft_token=x_guest_draft_token,
        req_data=payload.model_dump(),
        correlation_id=_cid(request),
        defer_side_effects=defer_side_effects,
    )
    bg_payload = receipt.pop("_bg_task", None) if isinstance(receipt, dict) else None
    if bg_payload:
        background_tasks.add_task(
            intake_service.run_post_submit_side_effects,
            grievance_id=uuid.UUID(bg_payload["grievance_id"]),
            correlation_id=bg_payload["correlation_id"],
            recipient_email=bg_payload["recipient_email"],
            public_ref=bg_payload["public_ref"],
            department_name=bg_payload["department_name"],
            resolution_due_at_iso=bg_payload["resolution_due_at_iso"],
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
