"""Private object storage & magic-byte MIME/malware verification (APR-047: 10/3/3 limits)."""

import hashlib
import uuid
from dataclasses import dataclass
from pathlib import Path

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.db.enums import FileKind, ScanStatus

# Exact locked evidence limits — IDENTICAL for Logged-In Citizens AND Guests (APR-047)
MAX_IMAGES = 10
MAX_VIDEOS = 3
MAX_PDFS = 3

# Conservative reference per-file byte caps for safe local/demo processing
MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_VIDEO_BYTES = 50 * 1024 * 1024  # 50 MB
MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB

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

    if head.startswith(b"\xff\xd8\xff") and ext in {"jpg", "jpeg"}:
        return DetectedFileInfo(FileKind.IMAGE, "image/jpeg", MAX_IMAGE_BYTES, MAX_IMAGES)
    if head.startswith(b"\x89PNG\r\n\x1a\n") and ext == "png":
        return DetectedFileInfo(FileKind.IMAGE, "image/png", MAX_IMAGE_BYTES, MAX_IMAGES)
    if len(head) >= 12 and head[4:8] == b"ftyp" and ext == "mp4":
        return DetectedFileInfo(FileKind.VIDEO, "video/mp4", MAX_VIDEO_BYTES, MAX_VIDEOS)
    if head.startswith(b"%PDF-") and ext == "pdf":
        return DetectedFileInfo(FileKind.PDF, "application/pdf", MAX_PDF_BYTES, MAX_PDFS)

    raise AppError(
        message=(
            "Unsupported or mismatched file content. Allowed: JPG/PNG photos (max 10), "
            "MP4 videos (max 3), and PDF documents (max 3)."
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
        # ClamAV daemon not connected locally -> fail safely
        return ScanStatus.ERROR, "Antivirus scanner daemon is unreachable."
    # Default fail_closed: refuse marking unverified bytes CLEAN without active scanner
    return ScanStatus.PENDING, "Malware scanner is not configured (fail_closed policy)."


def store_private_evidence_bytes(content: bytes, suffix: str) -> tuple[str, str]:
    """Write bytes to private storage directory using random UUID key (blocks path traversal)."""
    settings = get_settings()
    root = Path(settings.storage_local_root).resolve()
    root.mkdir(parents=True, exist_ok=True)
    safe_suffix = (
        suffix.lower() if suffix.lower() in {".jpg", ".jpeg", ".png", ".mp4", ".pdf"} else ""
    )
    object_key = f"evidence/{uuid.uuid4().hex}{safe_suffix}"
    target = (root / object_key).resolve()
    if not str(target).startswith(str(root)):
        raise AppError(
            message="Invalid storage destination.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=400,
        )
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    sha256 = hashlib.sha256(content).hexdigest()
    return object_key, sha256


def delete_private_evidence_object(object_key: str) -> None:
    settings = get_settings()
    root = Path(settings.storage_local_root).resolve()
    target = (root / object_key).resolve()
    if str(target).startswith(str(root)) and target.exists():
        target.unlink(missing_ok=True)
