"""Extension 04 (HackFusion 4.0) FastAPI Router: Field Verification & Anti-Spoofing."""

from __future__ import annotations

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_auth, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.enums import ActorType, EvidenceStage, ProcessingStatus, RoleCode
from app.db.session import get_db
from app.models.grievance import Grievance
from app.models.workflow import EvidenceFile
from app.schemas.field_verification import (
    AnalyzeExistingEvidenceRequest,
    DemoCompareRequest,
    HumanVerificationReviewRequest,
)
from app.services import field_verification_service as svc
from app.services.storage_service import (
    detect_file_kind_from_bytes,
    scan_bytes_for_malware,
    store_private_evidence_bytes,
)

field_verification_router = APIRouter(tags=["field_verification"])

DbDep = Annotated[Session, Depends(get_db)]
AuthDep = Annotated[AuthContext, Depends(require_auth)]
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


def _parse_opt_uuid(raw: str | None) -> uuid.UUID | None:
    if not raw:
        return None
    try:
        return uuid.UUID(raw)
    except ValueError as exc:
        raise AppError(
            message="Invalid evidence ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc


@field_verification_router.post("/field-verification/demo-compare")
def demo_compare_sample_photos(
    payload: DemoCompareRequest,
    request: Request,
    _ctx: StaffDep,
) -> dict[str, Any]:
    """Run one-click Demo Check with synthetic sample photos (plausible repair vs suspicious)."""
    data = svc.run_demo_comparison(payload.suspicious_mode)
    return make_success_response(
        data=data,
        message="Demo Check comparison completed (human reviewer confirmation always required).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@field_verification_router.get("/grievances/{public_ref}/field-verification")
def list_field_verifications(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: AuthDep,
) -> dict[str, Any]:
    ref = public_ref.strip().upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    if ctx.role == RoleCode.CITIZEN and grv.citizen_user_id != ctx.user.id:
        raise AppError(
            message="You do not have permission to view this grievance.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    data = svc.list_verifications_for_grievance(
        db, public_ref=ref, citizen_safe=(ctx.role == RoleCode.CITIZEN)
    )
    return make_success_response(
        data=data,
        message="Field verification history loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@field_verification_router.post("/grievances/{public_ref}/field-verification/analyze")
def analyze_existing_field_evidence(
    public_ref: str,
    payload: AnalyzeExistingEvidenceRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    data = svc.run_and_persist_verification(
        db,
        public_ref=public_ref,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
        before_evidence_id=_parse_opt_uuid(payload.before_evidence_id),
        after_evidence_id=_parse_opt_uuid(payload.after_evidence_id),
        before_captured_at=payload.before_captured_at,
        after_captured_at=payload.after_captured_at,
        after_latitude=payload.after_latitude,
        after_longitude=payload.after_longitude,
    )
    return make_success_response(
        data=data,
        message="Field evidence analyzed. Human reviewer confirmation is required.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@field_verification_router.post("/grievances/{public_ref}/field-verification/upload-and-verify")
async def upload_and_verify_field_photos(
    public_ref: str,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
    before_photo: Annotated[UploadFile | None, File()] = None,
    after_photo: Annotated[UploadFile, File()] = ...,
    before_captured_at: Annotated[str | None, Form()] = None,
    after_captured_at: Annotated[str | None, Form()] = None,
    after_latitude: Annotated[float | None, Form()] = None,
    after_longitude: Annotated[float | None, Form()] = None,
) -> dict[str, Any]:
    ref = public_ref.strip().upper()
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)

    actor_type = (
        ActorType.DEVELOPER_MAIN_ADMIN
        if ctx.role == RoleCode.DEVELOPER_MAIN_ADMIN
        else (ActorType.STATE_ADMIN if ctx.role == RoleCode.STATE_ADMIN else ActorType.DISTRICT_MUNICIPAL_ADMIN)
    )

    def _store_one(upload: UploadFile, content: bytes, stage: EvidenceStage) -> uuid.UUID:
        fname = upload.filename or f"{stage.value.lower()}.jpg"
        info = detect_file_kind_from_bytes(fname, content[:32])
        if len(content) > info.max_bytes:
            raise AppError(
                message="File exceeds allowed size limit.",
                error_code=ErrorCode.FILE_TOO_LARGE,
                status_code=413,
            )
        scan_status, q_reason = scan_bytes_for_malware(content)
        suffix = f".{fname.rsplit('.', 1)[-1].lower()}" if "." in fname else ".jpg"
        obj_key, sha256 = store_private_evidence_bytes(content, suffix)
        ev = EvidenceFile(
            grievance_id=grv.id,
            uploaded_by_type=actor_type,
            uploaded_by_id=ctx.user.id,
            evidence_stage=stage,
            original_filename=fname[:255],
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
        return ev.id

    before_id: uuid.UUID | None = None
    if before_photo is not None:
        b_bytes = await before_photo.read()
        before_id = _store_one(before_photo, b_bytes, EvidenceStage.RESOLUTION_BEFORE)
    a_bytes = await after_photo.read()
    after_id = _store_one(after_photo, a_bytes, EvidenceStage.RESOLUTION_AFTER)
    db.commit()

    data = svc.run_and_persist_verification(
        db,
        public_ref=ref,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
        before_evidence_id=before_id,
        after_evidence_id=after_id,
        before_captured_at=before_captured_at,
        after_captured_at=after_captured_at,
        after_latitude=after_latitude,
        after_longitude=after_longitude,
    )
    return make_success_response(
        data=data,
        message="Photos uploaded and anti-spoofing analysis completed (human review required).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@field_verification_router.post("/grievances/{public_ref}/field-verification/{verification_id}/review")
def review_field_verification(
    public_ref: str,
    verification_id: str,
    payload: HumanVerificationReviewRequest,
    request: Request,
    db: DbDep,
    ctx: StaffDep,
) -> dict[str, Any]:
    vid = _parse_opt_uuid(verification_id)
    assert vid is not None
    data = svc.submit_human_review(
        db,
        public_ref=public_ref,
        verification_id=vid,
        decision=payload.decision,
        reason=payload.reason,
        actor_user=ctx.user,
        actor_role=ctx.role,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message=f"Human review recorded: {payload.decision}.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
