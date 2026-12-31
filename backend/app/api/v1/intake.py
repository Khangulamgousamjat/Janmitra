"""Phase 6A FastAPI routes: Intake, Drafts, Evidence Uploads (10/3/3 Guest+Citizen), Submit."""

import base64
import json
import logging
import re
import urllib.error
import urllib.request
import uuid
from typing import Annotated, Any

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, Header, Request, UploadFile
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.agents.utils import detect_language_script
from app.api.deps import AuthContext, get_optional_auth, require_auth
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.session import get_db
from app.schemas.intake import (
    ConversationalChatRequest,
    CreateDraftRequest,
    StructureIntakeRequest,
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


logger = logging.getLogger("janmitra.intake")

_MAX_AUDIO_BYTES = 15 * 1024 * 1024
_USER_AGENT = "JanMitra-API/1.0"
_GEMINI_AUDIO_FALLBACK_MODEL = "gemini-flash-lite-latest"


def _clean_audio_mime(raw_ct: str | None, filename: str | None) -> str:
    ct = (raw_ct or "").split(";")[0].strip().lower()
    if ct.startswith("audio/"):
        return ct
    name = (filename or "").lower()
    if name.endswith(".wav"):
        return "audio/wav"
    if name.endswith(".ogg") or name.endswith(".oga") or name.endswith(".opus"):
        return "audio/ogg"
    if name.endswith(".m4a") or name.endswith(".aac"):
        return "audio/mp4"
    if name.endswith(".mp3"):
        return "audio/mpeg"
    return "audio/webm"


def _transcribe_via_gemini_audio(
    *,
    api_key: str,
    model: str,
    audio_bytes: bytes,
    mime_type: str,
    language: str | None,
    timeout: int = 25,
) -> str:
    """Transcribe citizen audio natively via Gemini inlineData (strict Devanagari for HI/MR)."""
    lang = (language or "").strip().lower()
    if lang == "mr":
        prompt = (
            "Transcribe this spoken Marathi complaint audio verbatim into accurate "
            "Marathi Devanagari script (मराठी देवनागरी). Do NOT translate to English "
            "and do NOT write Roman/Latin transliteration. If there is only silence or "
            "no human speech, return an empty string. Output ONLY the transcript text."
        )
    elif lang == "hi":
        prompt = (
            "Transcribe this spoken Hindi complaint audio verbatim into accurate "
            "Hindi Devanagari script (हिंदी देवनागरी). Do NOT translate to English "
            "and do NOT write Roman/Latin transliteration. If there is only silence or "
            "no human speech, return an empty string. Output ONLY the transcript text."
        )
    else:
        prompt = (
            "Transcribe this spoken civic complaint audio verbatim in the exact language "
            "spoken (keep Marathi/Hindi in Devanagari script, English in English). "
            "If there is only silence or no human speech, return an empty string. "
            "Output ONLY the transcript text."
        )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = json.dumps(
        {
            "contents": [
                {
                    "role": "user",
                    "parts": [
                        {"text": prompt},
                        {
                            "inlineData": {
                                "mimeType": mime_type,
                                "data": base64.b64encode(audio_bytes).decode("ascii"),
                            }
                        },
                    ],
                }
            ],
            "generationConfig": {"temperature": 0.0},
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
            "User-Agent": _USER_AGENT,
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        envelope = json.loads(resp.read().decode("utf-8"))
    candidates = envelope.get("candidates") or []
    parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
    text = "".join(str(p.get("text", "")) for p in parts if isinstance(p, dict)).strip()
    return text.strip('"').strip()


_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_FOREIGN_LATIN_DIACRITIC_RE = re.compile(r"[þðæøåäöüëïğşçćłńśźżÁÉÍÓÚÝÞÐÆØ]")
_WHISPER_HALLUCINATION_EXACT = frozenset(
    {
        "लिखें",
        "लिखें।",
        "लिहा",
        "लिहा।",
        "लिए",
        "धन्यवाद",
        "thank you",
        "thank you for watching",
        "thanks for watching",
        "subtitles by",
        "subscribe",
        "mbc",
        "you",
    }
)


def _is_valid_transcript_for_lang(text: str, declared_lang: str | None) -> bool:
    """Reject wrong-script Whisper hallucinations (e.g. Icelandic when HI/MR requested)."""
    cleaned = (text or "").strip()
    if not cleaned:
        return False
    low = cleaned.lower().strip(" .,!?;:")
    if low in _WHISPER_HALLUCINATION_EXACT:
        return False
    # Reject Icelandic/Nordic/Eastern-European hallucinations immediately
    if len(_FOREIGN_LATIN_DIACRITIC_RE.findall(cleaned)) >= 1:
        return False
    if declared_lang in {"hi", "mr"}:
        dev_chars = len(_DEVANAGARI_RE.findall(cleaned))
        alpha_chars = sum(1 for ch in cleaned if ch.isalpha())
        # Require meaningful Devanagari script when Hindi or Marathi is explicitly chosen
        if dev_chars == 0:
            return False
        if alpha_chars > 0 and (dev_chars / alpha_chars) < 0.45:
            return False
    return True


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
    _add_field("temperature", "0")
    if language in {"en", "hi", "mr"}:
        _add_field("language", language)
    # Note: Do NOT pass instruction sentences in Whisper `prompt` — Whisper treats `prompt`
    # as prior audio context and hallucinates words like "लिखें।" / "लिए" on quiet clips.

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
    """Multi-provider EN/HI/MR transcription: Groq Whisper -> Gemini Audio -> OpenAI Whisper.

    Adds explicit User-Agent so Cloudflare WAF does not reject Python urllib with 403 Error 1010,
    and falls back automatically so Marathi & Hindi ALWAYS output accurate Devanagari.
    """
    settings = get_settings()
    if not (settings.groq_api_key or settings.gemini_api_key or settings.openai_api_key):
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

    declared_lang = (language or "").strip().lower() or None
    safe_filename = upload.filename or "voice-note.webm"
    safe_mime = _clean_audio_mime(upload.content_type, safe_filename)

    attempts: list[tuple[str, str]] = []
    # For Hindi & Marathi, Gemini Native Audio (strict Devanagari prompt) and full Groq
    # whisper-large-v3 outperform whisper-large-v3-turbo dramatically on Indian accents
    # and never hallucinate Icelandic/foreign Latin scripts.
    if declared_lang in {"hi", "mr"}:
        if settings.gemini_api_key:
            g_model = (settings.gemini_model or "").strip() or _GEMINI_AUDIO_FALLBACK_MODEL
            attempts.append(("gemini_audio", g_model))
            if g_model != _GEMINI_AUDIO_FALLBACK_MODEL:
                attempts.append(("gemini_audio", _GEMINI_AUDIO_FALLBACK_MODEL))
        if settings.groq_api_key:
            attempts.append(("groq_whisper", "whisper-large-v3"))
            turbo_model = settings.groq_whisper_model or "whisper-large-v3-turbo"
            if turbo_model != "whisper-large-v3":
                attempts.append(("groq_whisper", turbo_model))
        if settings.openai_api_key:
            attempts.append(("openai_whisper", "whisper-1"))
    else:
        if settings.groq_api_key:
            attempts.append(("groq_whisper", "whisper-large-v3"))
            turbo_model = settings.groq_whisper_model or "whisper-large-v3-turbo"
            if turbo_model != "whisper-large-v3":
                attempts.append(("groq_whisper", turbo_model))
        if settings.gemini_api_key:
            g_model = (settings.gemini_model or "").strip() or _GEMINI_AUDIO_FALLBACK_MODEL
            attempts.append(("gemini_audio", g_model))
            if g_model != _GEMINI_AUDIO_FALLBACK_MODEL:
                attempts.append(("gemini_audio", _GEMINI_AUDIO_FALLBACK_MODEL))
        if settings.openai_api_key:
            attempts.append(("openai_whisper", "whisper-1"))

    errors_seen: list[str] = []
    transcript = ""
    provider_used = ""
    succeeded = False
    rejected_wrong_script = False

    for provider_label, model_name in attempts:
        try:
            if provider_label in {"groq_whisper", "openai_whisper"}:
                api_key = (
                    settings.groq_api_key
                    if provider_label == "groq_whisper"
                    else settings.openai_api_key
                )
                endpoint = (
                    "https://api.groq.com/openai/v1/audio/transcriptions"
                    if provider_label == "groq_whisper"
                    else "https://api.openai.com/v1/audio/transcriptions"
                )
                body, ctype = _build_whisper_multipart(
                    raw,
                    safe_filename,
                    safe_mime,
                    declared_lang,
                    model_name=model_name,
                )
                req = urllib.request.Request(
                    endpoint,
                    data=body,
                    headers={
                        "Authorization": f"Bearer {api_key}",
                        "Content-Type": ctype,
                        "User-Agent": _USER_AGENT,
                    },
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=25) as resp:  # noqa: S310
                    payload = json.loads(resp.read().decode("utf-8"))
                candidate_text = str(payload.get("text") or "").strip()
            else:
                candidate_text = _transcribe_via_gemini_audio(
                    api_key=settings.gemini_api_key,
                    model=model_name,
                    audio_bytes=raw,
                    mime_type=safe_mime,
                    language=declared_lang,
                    timeout=25,
                )
            if not candidate_text:
                errors_seen.append(f"{provider_label}:{model_name}:empty")
                continue
            if not _is_valid_transcript_for_lang(candidate_text, declared_lang):
                rejected_wrong_script = True
                errors_seen.append(f"{provider_label}:{model_name}:wrong_script")
                logger.warning(
                    "transcribe_rejected_bad_script provider=%s model=%s lang=%s",
                    provider_label,
                    model_name,
                    declared_lang,
                )
                continue
            transcript = candidate_text
            provider_used = provider_label
            succeeded = True
            break
        except urllib.error.HTTPError as exc:
            errors_seen.append(f"{provider_label}:http_{exc.code}")
            logger.warning(
                "transcribe_provider_http_error provider=%s model=%s status=%s",
                provider_label,
                model_name,
                exc.code,
            )
            continue
        except Exception as exc:
            errors_seen.append(f"{provider_label}:{type(exc).__name__}")
            logger.warning(
                "transcribe_provider_failed provider=%s model=%s error=%s",
                provider_label,
                model_name,
                type(exc).__name__,
            )
            continue

    if not succeeded:
        if rejected_wrong_script:
            return JSONResponse(
                status_code=200,
                content=make_success_response(
                    data={
                        "transcript": "",
                        "provider": "none",
                        "detected_language": declared_lang or "en",
                        "script_warning": True,
                    },
                    message=(
                        "Could not recognize clear speech in the selected language. "
                        "Your voice note is still saved for the officer — please re-record closer to the mic or type below."
                    ),
                    correlation_id=_cid(request),
                    schema_version=settings.schema_version,
                ),
            )
        raise AppError(
            message=(
                "Voice transcription service is temporarily unavailable. "
                "Your voice note is still saved for the officer — please type a short summary."
            ),
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
            details={"providers_tried": errors_seen},
        )

    detected_language = detect_language_script(transcript, declared=declared_lang or "en")
    return JSONResponse(
        status_code=200,
        content=make_success_response(
            data={
                "transcript": transcript,
                "provider": provider_used,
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


@intake_router.post("/intake/chat")
def conversational_chat_turn(
    payload: ConversationalChatRequest,
    request: Request,
    db: DbDep,
) -> dict[str, Any]:
    """Multi-turn conversational AI chatbot turn (EN/HI/MR/Hinglish) for voice-enabled intake."""
    data = intake_service.run_conversational_chat_turn(
        db,
        message=payload.message,
        language=payload.language,
        history=[{"role": h.role, "text": h.text} for h in payload.history],
        collected_text=payload.collected_text,
        turn_count=payload.turn_count,
        interview_mode=payload.interview_mode,
        current_step=payload.current_step,
        is_logged_in=payload.is_logged_in,
        collected_fields=payload.collected_fields,
    )
    return make_success_response(
        data=data,
        message="Conversational reply generated.",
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
    # Guest submissions rely on sliding-window rate limiting, WAF, Idempotency-Key & malware scan
    # (no Cloudflare CAPTCHA gate inside chat / guest submission per UX directive).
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


class SpeakTtsRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1200)
    language: str = Field(default="en", pattern="^(en|hi|mr|hinglish)$")


_TTS_CACHE: dict[tuple[str, str], bytes] = {}
_TTS_CACHE_MAX = 120
_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
_MARATHI_SCRIPT_HINT_RE = re.compile(
    r"(?:ळ|आहे|नाही|तुमची|तक्रार|किंवा|मध्ये|नोंदवा|सांगा|प्रभाग|पाणी|आणि|करा|झाले|माहिती)"
)
_TTS_VOICE_BY_LANG: dict[str, str] = {
    "en": "en-IN-PrabhatNeural",
    "hi": "hi-IN-MadhurNeural",
    "mr": "mr-IN-ManoharNeural",
    "hinglish": "hi-IN-MadhurNeural",
}


def _select_tts_voice_candidates(clean_text: str, language: str) -> list[str]:
    """Use Prabhat strictly for English; native Manohar for Marathi, Madhur for Hindi/Hinglish."""
    lang = (language or "en").strip().lower()
    if lang == "mr":
        return ["mr-IN-ManoharNeural", "hi-IN-MadhurNeural"]
    if lang in {"hi", "hinglish"}:
        return ["hi-IN-MadhurNeural"]
    if _DEVANAGARI_RE.search(clean_text):
        # en-IN-PrabhatNeural returns 0 bytes on Devanagari; auto-route Devanagari text safely.
        if _MARATHI_SCRIPT_HINT_RE.search(clean_text):
            return ["mr-IN-ManoharNeural", "hi-IN-MadhurNeural"]
        return ["hi-IN-MadhurNeural"]
    return [_TTS_VOICE_BY_LANG["en"]]


@intake_router.post("/intake/tts")
async def synthesize_speech_tts(payload: SpeakTtsRequest) -> Response:
    """Language-native Indian neural TTS: Prabhat (EN only), Manohar (MR), Madhur (HI & Hinglish).

    Uses strict per-attempt timeouts + fast retry so transient Edge TTS WebSocket stalls NEVER hang
    a voice call. Gracefully returns 503 so browsers fall back cleanly to SpeechSynthesis.
    """
    import asyncio

    clean_text = re.sub(r"\s+", " ", payload.text).strip()[:1200]
    if not clean_text:
        raise AppError(
            message="Text is required for speech.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )

    candidates = _select_tts_voice_candidates(clean_text, payload.language)
    for voice in candidates:
        cached = _TTS_CACHE.get((voice, clean_text))
        if cached:
            return Response(
                content=cached,
                media_type="audio/mpeg",
                headers={"Cache-Control": "public, max-age=3600", "X-TTS-Voice": voice},
            )

    try:
        import edge_tts  # type: ignore[import-not-found]
    except Exception:
        return JSONResponse(status_code=503, content={"status": "error", "message": "TTS unavailable"})

    async def _synthesize_once(text: str, voice_name: str) -> bytes:
        audio = bytearray()
        async for chunk in edge_tts.Communicate(
            text, voice_name, rate="+0%", pitch="+0Hz"
        ).stream():
            if chunk.get("type") == "audio" and chunk.get("data"):
                audio.extend(chunk["data"])
        return bytes(audio)

    # Cap per-attempt wait strictly so a stalled Edge WebSocket fails fast & retries cleanly.
    attempt_timeout = 6.5 if len(clean_text) > 350 else 3.8
    for voice in candidates:
        max_tries = 2 if len(candidates) == 1 else 1
        for _attempt in range(max_tries):
            try:
                data = await asyncio.wait_for(
                    _synthesize_once(clean_text, voice),
                    timeout=attempt_timeout,
                )
                if not data:
                    continue
                if len(_TTS_CACHE) >= _TTS_CACHE_MAX:
                    _TTS_CACHE.pop(next(iter(_TTS_CACHE)), None)
                _TTS_CACHE[(voice, clean_text)] = data
                return Response(
                    content=data,
                    media_type="audio/mpeg",
                    headers={"Cache-Control": "public, max-age=3600", "X-TTS-Voice": voice},
                )
            except Exception as exc:
                logging.getLogger(__name__).warning(
                    "edge-tts synthesis failed for voice=%s err=%s",
                    voice,
                    type(exc).__name__,
                )
                continue

    return JSONResponse(status_code=503, content={"status": "error", "message": "TTS unavailable"})
