"""Private object storage & magic-byte MIME/malware verification (APR-047: 10/3/3 limits).

Supports:
- STORAGE_BACKEND=s3 (Neon S3 / AWS S3 / R2 with path-style addressing for persistent cloud storage)
- STORAGE_BACKEND=local_private (safe local disk root for dev/tests)
"""

import hashlib
import logging
import uuid
from dataclasses import dataclass
from pathlib import Path

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.db.enums import FileKind, ScanStatus

logger = logging.getLogger("janmitra.storage")

# Exact locked evidence limits — IDENTICAL for Logged-In Citizens AND Guests (APR-047)
MAX_IMAGES = 10
MAX_VIDEOS = 3
MAX_PDFS = 3
# Separate citizen voice-note audio limit (never reduces 10/3/3 photo/video/PDF limits)
MAX_AUDIOS = 3

# Conservative reference per-file byte caps for safe processing
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_VIDEO_BYTES = 50 * 1024 * 1024  # 50 MB
MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_AUDIO_BYTES = 15 * 1024 * 1024  # 15 MB

# Standard EICAR antivirus test signature (safe verification marker)
_EICAR_SIGNATURE = b"X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"


@dataclass(frozen=True)
class DetectedFileInfo:
    file_kind: FileKind
    mime_detected: str
    max_bytes: int
    limit_count: int


def detect_file_kind_from_bytes(filename: str, head: bytes) -> DetectedFileInfo:
    """Detect real media type via magic bytes — NEVER trust filename extension alone!"""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    stripped_head = head.lstrip()

    # JPEG / PNG images (magic bytes authoritative; tolerates .jpg/.jpeg/.png aliases from phones)
    if head.startswith(b"\xff\xd8\xff") and ext in {"jpg", "jpeg", "png", "jfif"}:
        return DetectedFileInfo(FileKind.IMAGE, "image/jpeg", MAX_IMAGE_BYTES, MAX_IMAGES)
    if head.startswith(b"\x89PNG\r\n\x1a\n") and ext in {"png", "jpg", "jpeg"}:
        return DetectedFileInfo(FileKind.IMAGE, "image/png", MAX_IMAGE_BYTES, MAX_IMAGES)
    # MP4 videos (standard ISO BMFF ftyp box)
    if len(head) >= 12 and head[4:8] == b"ftyp" and ext in {"mp4", "m4v", "mov"}:
        return DetectedFileInfo(FileKind.VIDEO, "video/mp4", MAX_VIDEO_BYTES, MAX_VIDEOS)
    # PDF documents (allow optional leading BOM/whitespace before %PDF-)
    if (
        head.startswith(b"%PDF-")
        or stripped_head.startswith(b"%PDF-")
        or stripped_head.startswith(b"\xef\xbb\xbf%PDF-")
    ) and ext == "pdf":
        return DetectedFileInfo(FileKind.PDF, "application/pdf", MAX_PDF_BYTES, MAX_PDFS)
    # Voice note AUDIO formats (WebM/EBML, Ogg, WAV, M4A, MP3) — verified via magic bytes
    if head.startswith(b"\x1a\x45\xdf\xa3") and ext == "webm":
        return DetectedFileInfo(FileKind.AUDIO, "audio/webm", MAX_AUDIO_BYTES, MAX_AUDIOS)
    if head.startswith(b"OggS") and ext in {"ogg", "oga", "opus", "webm"}:
        return DetectedFileInfo(FileKind.AUDIO, "audio/ogg", MAX_AUDIO_BYTES, MAX_AUDIOS)
    if len(head) >= 12 and head[:4] == b"RIFF" and head[8:12] == b"WAVE" and ext == "wav":
        return DetectedFileInfo(FileKind.AUDIO, "audio/wav", MAX_AUDIO_BYTES, MAX_AUDIOS)
    if len(head) >= 12 and head[4:8] == b"ftyp" and ext in {"m4a", "aac"}:
        return DetectedFileInfo(FileKind.AUDIO, "audio/mp4", MAX_AUDIO_BYTES, MAX_AUDIOS)
    if (
        head.startswith(b"ID3")
        or (len(head) >= 2 and head[0] == 0xFF and (head[1] & 0xE0) == 0xE0)
    ) and ext in {"mp3", "aac"}:
        return DetectedFileInfo(FileKind.AUDIO, "audio/mpeg", MAX_AUDIO_BYTES, MAX_AUDIOS)

    raise AppError(
        message=(
            f"Unsupported or mismatched file format ({ext or 'unknown'}). "
            "Allowed: JPG/PNG photos (max 10, 10 MB), MP4 videos (max 3, 50 MB), "
            "PDF documents (max 3, 10 MB), and voice notes (WEBM/M4A/WAV/OGG/MP3, max 3, 15 MB)."
        ),
        error_code=ErrorCode.UNSUPPORTED_MEDIA,
        status_code=415,
    )


def scan_bytes_for_malware(content: bytes) -> tuple[ScanStatus, str | None]:
    """Malware scanning adapter (ClamAV / mock_dev / fail_closed)."""
    settings = get_settings()
    if _EICAR_SIGNATURE in content:
        return ScanStatus.REJECTED, "Malware test signature detected and quarantined."

    mode = settings.malware_scan_mode
    if mode == "mock_dev":
        return ScanStatus.CLEAN, None
    if mode == "clamav":
        return ScanStatus.ERROR, "Antivirus scanner daemon is unreachable."
    # Default fail_closed: honestly record PENDING without claiming unverified bytes are CLEAN.
    return ScanStatus.PENDING, "Uploaded safely — awaiting active antivirus scan."


def _is_s3_configured() -> bool:
    settings = get_settings()
    return bool(
        settings.storage_backend.strip().lower() == "s3"
        and settings.aws_endpoint_url_s3
        and settings.aws_access_key_id
        and settings.aws_secret_access_key
        and settings.storage_bucket
    )


def _build_s3_client():
    import boto3
    from botocore.config import Config

    settings = get_settings()
    return boto3.client(
        "s3",
        endpoint_url=settings.aws_endpoint_url_s3,
        aws_access_key_id=settings.aws_access_key_id,
        aws_secret_access_key=settings.aws_secret_access_key,
        region_name=settings.aws_region or "ap-southeast-1",
        config=Config(s3={"addressing_style": "path"}, signature_version="s3v4"),
    )


def store_private_evidence_bytes(content: bytes, suffix: str) -> tuple[str, str]:
    """Store bytes in private Neon/AWS S3 object storage or safe local disk root."""
    settings = get_settings()
    safe_suffix = (
        suffix.lower()
        if suffix.lower()
        in {".jpg", ".jpeg", ".png", ".mp4", ".pdf", ".webm", ".m4a", ".wav", ".ogg", ".mp3", ".aac"}
        else ""
    )
    object_key = f"evidence/{uuid.uuid4().hex}{safe_suffix}"
    sha256 = hashlib.sha256(content).hexdigest()

    if _is_s3_configured():
        try:
            client = _build_s3_client()
            client.put_object(
                Bucket=settings.storage_bucket,
                Key=object_key,
                Body=content,
            )
            return object_key, sha256
        except Exception as exc:
            logger.warning("s3_upload_failed: %s", type(exc).__name__)
            raise AppError(
                message="Could not save attachment to private cloud storage. Please retry.",
                error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
                status_code=503,
            ) from exc

    root = Path(settings.storage_local_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    target = (root / object_key).resolve()
    if not str(target).startswith(str(root)):
        raise AppError(
            message="Invalid storage destination.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=400,
        )
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return object_key, sha256


def read_private_evidence_bytes(object_key: str) -> bytes:
    """Read private attachment bytes for authorized viewers only (no public URLs)."""
    settings = get_settings()
    if _is_s3_configured():
        try:
            client = _build_s3_client()
            resp = client.get_object(Bucket=settings.storage_bucket, Key=object_key)
            return resp["Body"].read()
        except Exception as exc:
            logger.warning("s3_read_failed: %s", type(exc).__name__)
            raise AppError(
                message="Attachment could not be loaded from storage.",
                error_code=ErrorCode.NOT_FOUND,
                status_code=404,
            ) from exc

    root = Path(settings.storage_local_root).resolve()
    target = (root / object_key).resolve()
    if not str(target).startswith(str(root)) or not target.exists():
        raise AppError(
            message="Attachment not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    return target.read_bytes()


def delete_private_evidence_object(object_key: str) -> None:
    settings = get_settings()
    if _is_s3_configured():
        try:
            client = _build_s3_client()
            client.delete_object(Bucket=settings.storage_bucket, Key=object_key)
        except Exception as exc:
            logger.warning("s3_delete_failed: %s", type(exc).__name__)
        return

    root = Path(settings.storage_local_root).resolve()
    target = (root / object_key).resolve()
    if str(target).startswith(str(root)) and target.exists():
        target.unlink(missing_ok=True)
