"""Extension 04 (HackFusion 4.0): Field Verification & Anti-Spoofing Forensics Engine.

Performs fair, explainable, deterministic verification comparing:
- Original complaint context & reported GPS location
- BEFORE and AFTER photographs (SHA-256 reuse, cross-case reuse, perceptual 64-bit dHash,
  multi-scale cropped-copy NCC detector, visual change summary, blur/brightness clarity)
- EXIF (or supplied) GPS distance (Haversine) and timestamp ordering

Fairness & Safety Invariants:
- `ai_proves_repair` is ALWAYS False — an AI assessment alone can never prove a repair.
- `requires_human_reviewer` is ALWAYS True.
- Missing timestamps, missing GPS, or unclear/dark/blurry images go strictly into
  `uncertain` (request more evidence) — NEVER treated as proof of cheating.
"""

from __future__ import annotations

import hashlib
import io
import math
import re
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError, ErrorCode
from app.core.security import ensure_utc
from app.db.enums import ActorType, EvidenceStage, FileKind, RoleCode
from app.models.field_verification import EvidenceVerification
from app.models.governance import AuditEvent
from app.models.grievance import Grievance, GrievanceLocation
from app.models.identity import User
from app.models.workflow import EvidenceFile
from app.services.storage_service import read_private_evidence_bytes

try:
    import numpy as np
    from PIL import ExifTags, Image, ImageDraw

    _PIL_AVAILABLE = True
except Exception:  # pragma: no cover
    _PIL_AVAILABLE = False

GPS_MATCH_METERS = 100.0
GPS_UNCERTAIN_METERS = 500.0
DHASH_NEAR_IDENTICAL = 2
DHASH_SUSPICIOUS = 6
CROP_NCC_THRESHOLD = 0.90
MIN_WIDTH_PX = 160
MIN_HEIGHT_PX = 120


def _sanitize_ref(raw: str) -> str:
    return re.sub(r"\s+", "", raw).upper()


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1 - a))), 1)


def _parse_iso_dt(raw: str | None) -> datetime | None:
    if not raw or not raw.strip():
        return None
    s = raw.strip().replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(s)
        return ensure_utc(dt)
    except Exception:
        return None


def _extract_exif_metadata(raw_bytes: bytes) -> dict[str, Any]:
    """Safely extract EXIF timestamp and GPS coordinates when present in JPEG bytes."""
    meta: dict[str, Any] = {"captured_at": None, "latitude": None, "longitude": None}
    if not _PIL_AVAILABLE:
        return meta
    try:
        img = Image.open(io.BytesIO(raw_bytes))
        exif = img.getexif()
        if not exif:
            return meta
        tag_map = {ExifTags.TAGS.get(k, str(k)): v for k, v in exif.items()}
        for key in ("DateTimeOriginal", "DateTime"):
            val = tag_map.get(key)
            if isinstance(val, str) and val.strip():
                try:
                    dt = datetime.strptime(val.strip()[:19], "%Y:%m:%d %H:%M:%S")
                    meta["captured_at"] = dt.replace(tzinfo=UTC)
                    break
                except Exception:
                    pass
        gps_ifd = None
        try:
            gps_ifd = exif.get_ifd(0x8825)
        except Exception:
            gps_ifd = tag_map.get("GPSInfo")
        if isinstance(gps_ifd, dict):
            gps_names = {ExifTags.GPSTAGS.get(k, str(k)): v for k, v in gps_ifd.items()}

            def _to_deg(vals: Any) -> float | None:
                try:
                    d, m, s = [float(x) for x in vals]
                    return d + (m / 60.0) + (s / 3600.0)
                except Exception:
                    return None

            lat = _to_deg(gps_names.get("GPSLatitude"))
            lon = _to_deg(gps_names.get("GPSLongitude"))
            lat_ref = str(gps_names.get("GPSLatitudeRef", "N")).upper()
            lon_ref = str(gps_names.get("GPSLongitudeRef", "E")).upper()
            if lat is not None and lon is not None:
                if lat_ref == "S":
                    lat = -lat
                if lon_ref == "W":
                    lon = -lon
                meta["latitude"] = round(lat, 6)
                meta["longitude"] = round(lon, 6)
    except Exception:
        pass
    return meta


def _compute_dhash_hex(img: Any) -> str:
    """Compute 64-bit difference hash (dHash) robust to resizing & minor compression."""
    gray = img.convert("L").resize((9, 8), Image.Resampling.LANCZOS)
    arr = np.asarray(gray, dtype=np.int16)
    diff = arr[:, 1:] > arr[:, :-1]
    bits = 0
    for b in diff.flatten():
        bits = (bits << 1) | int(bool(b))
    return f"{bits:016x}"


def _hamming_hex(h1: str | None, h2: str | None) -> int | None:
    if not h1 or not h2:
        return None
    try:
        return bin(int(h1, 16) ^ int(h2, 16)).count("1")
    except Exception:
        return None


def _image_clarity_metrics(img: Any) -> dict[str, Any]:
    """Compute resolution, mean luminance, and edge-gradient variance (blur proxy)."""
    w, h = img.size
    gray = np.asarray(img.convert("L").resize((128, 96)), dtype=np.float32)
    mean_lum = float(np.mean(gray))
    gx = np.diff(gray, axis=1)
    gy = np.diff(gray, axis=0)
    sharpness = float(np.var(gx) + np.var(gy))
    issues: list[str] = []
    if w < MIN_WIDTH_PX or h < MIN_HEIGHT_PX:
        issues.append(f"Low resolution ({w}x{h}px)")
    if mean_lum < 25.0:
        issues.append(f"Very dark image (brightness {mean_lum:.0f}/255)")
    elif mean_lum > 240.0:
        issues.append(f"Overexposed/washed-out image (brightness {mean_lum:.0f}/255)")
    if sharpness < 18.0:
        issues.append(f"Blurry or low-detail image (clarity index {sharpness:.1f})")
    return {
        "width": w,
        "height": h,
        "mean_brightness": round(mean_lum, 1),
        "clarity_index": round(sharpness, 1),
        "unclear_reasons": issues,
    }


def _visual_change_metrics(before_img: Any, after_img: Any) -> dict[str, Any]:
    """Measure pixel & regional changes between BEFORE and AFTER frames."""
    size = (128, 96)
    b = np.asarray(before_img.convert("RGB").resize(size), dtype=np.float32)
    a = np.asarray(after_img.convert("RGB").resize(size), dtype=np.float32)
    diff = np.mean(np.abs(a - b), axis=2)  # 0..255
    mean_diff = float(np.mean(diff))
    changed_ratio = float(np.mean(diff > 18.0))
    # Regional focus: center-lower repair zone vs outer border
    center = diff[28:82, 24:104]
    center_changed = float(np.mean(center > 18.0))
    score = round(min(1.0, max(0.0, mean_diff / 60.0 * 0.5 + changed_ratio * 0.5)), 3)
    return {
        "mean_abs_diff": round(mean_diff, 2),
        "changed_pixel_pct": round(changed_ratio * 100.0, 1),
        "center_zone_changed_pct": round(center_changed * 100.0, 1),
        "visual_change_score": score,
    }


def _ncc_score(a: Any, b: Any) -> float:
    a0 = a - float(np.mean(a))
    b0 = b - float(np.mean(b))
    denom = float(np.linalg.norm(a0) * np.linalg.norm(b0))
    if denom < 1e-6:
        return 0.0
    return float(np.sum(a0 * b0) / denom)


def _detect_cropped_copy(img1: Any, img2: Any) -> dict[str, Any]:
    """Detect whether one image is a cropped/zoomed copy of an interior region of the other."""
    def _max_patch_ncc(large: Any, small: Any) -> tuple[float, float | None]:
        l_arr = np.asarray(large.convert("L").resize((64, 48)), dtype=np.float32)
        best_ncc = 0.0
        best_scale: float | None = None
        for scale in (0.55, 0.70, 0.85):
            ph = max(12, int(48 * scale))
            pw = max(16, int(64 * scale))
            s_arr = np.asarray(small.convert("L").resize((pw, ph)), dtype=np.float32)
            step = 4
            for y in range(0, 48 - ph + 1, step):
                for x in range(0, 64 - pw + 1, step):
                    patch = l_arr[y : y + ph, x : x + pw]
                    score = _ncc_score(patch, s_arr)
                    if score > best_ncc:
                        best_ncc = score
                        best_scale = scale
        return best_ncc, best_scale

    # Check both directions: AFTER cropped from BEFORE, and BEFORE cropped from AFTER
    ncc_1, sc_1 = _max_patch_ncc(img1, img2)
    ncc_2, sc_2 = _max_patch_ncc(img2, img1)
    if ncc_1 >= ncc_2:
        return {"max_ncc": round(ncc_1, 3), "matched_scale": sc_1, "direction": "AFTER_CROPPED_FROM_BEFORE"}
    return {"max_ncc": round(ncc_2, 3), "matched_scale": sc_2, "direction": "BEFORE_CROPPED_FROM_AFTER"}


def analyze_photo_pair_bytes(
    *,
    before_bytes: bytes | None,
    after_bytes: bytes,
    complaint_lat: float | None = None,
    complaint_lon: float | None = None,
    submitted_at: datetime | None = None,
    before_captured_at_hint: datetime | None = None,
    after_captured_at_hint: datetime | None = None,
    after_lat_hint: float | None = None,
    after_lon_hint: float | None = None,
    known_other_sha256s: set[str] | None = None,
    known_other_dhashes: list[tuple[str, str]] | None = None,
) -> dict[str, Any]:
    """Pure forensic analyzer returning structured 3-bucket report (matched / suspicious / uncertain)."""
    matched: list[dict[str, str]] = []
    suspicious: list[dict[str, str]] = []
    uncertain: list[dict[str, str]] = []

    after_sha = hashlib.sha256(after_bytes).hexdigest()
    before_sha = hashlib.sha256(before_bytes).hexdigest() if before_bytes else None

    before_dhash: str | None = None
    after_dhash: str | None = None
    hamming_dist: int | None = None
    crop_score: float | None = None
    visual_change_score: float | None = None
    gps_distance_m: float | None = None
    ts_delta_min: float | None = None
    change_summary = "No before photograph available for visual change comparison."

    # 1. Exact SHA-256 reuse check
    if before_sha and after_sha == before_sha:
        suspicious.append(
            {
                "code": "EXACT_PHOTO_REUSE",
                "detail": "The AFTER photo is byte-for-byte identical to the BEFORE photo (exact SHA-256 match).",
            }
        )
    if known_other_sha256s and after_sha in known_other_sha256s:
        suspicious.append(
            {
                "code": "CROSS_CASE_PHOTO_REUSE",
                "detail": "The AFTER photo matches an image already uploaded under another grievance (SHA-256 match).",
            }
        )

    # 2. Decode images with Pillow for perceptual hash, crop detection, visual change, clarity
    before_img = None
    after_img = None
    if _PIL_AVAILABLE:
        try:
            after_img = Image.open(io.BytesIO(after_bytes))
            after_img.load()
        except Exception:
            uncertain.append(
                {
                    "code": "UNCLEAR_IMAGE",
                    "detail": "AFTER image could not be decoded cleanly — please upload a valid JPG/PNG photo. This does NOT prove cheating.",
                }
            )
        if before_bytes:
            try:
                before_img = Image.open(io.BytesIO(before_bytes))
                before_img.load()
            except Exception:
                uncertain.append(
                    {
                        "code": "UNCLEAR_BEFORE_IMAGE",
                        "detail": "BEFORE image could not be decoded cleanly — request another reference image. This does NOT prove cheating.",
                    }
                )

    if after_img is not None:
        after_dhash = _compute_dhash_hex(after_img)
        after_clarity = _image_clarity_metrics(after_img)
        if after_clarity["unclear_reasons"]:
            uncertain.append(
                {
                    "code": "UNCLEAR_IMAGE",
                    "detail": (
                        f"AFTER photo quality issue ({', '.join(after_clarity['unclear_reasons'])}). "
                        "Ask for a clearer photo; this does NOT prove cheating."
                    ),
                }
            )
        else:
            matched.append(
                {
                    "code": "IMAGE_CLARITY_OK",
                    "detail": f"AFTER photo is clear ({after_clarity['width']}x{after_clarity['height']}px, brightness {after_clarity['mean_brightness']}/255).",
                }
            )

    if before_img is not None:
        before_dhash = _compute_dhash_hex(before_img)

    # 3. Perceptual dHash & cross-case near-duplicate check
    if before_dhash and after_dhash:
        hamming_dist = _hamming_hex(before_dhash, after_dhash)
        if hamming_dist is not None and hamming_dist <= DHASH_NEAR_IDENTICAL and after_sha != before_sha:
            suspicious.append(
                {
                    "code": "NEAR_IDENTICAL_REUSED_PHOTO",
                    "detail": f"AFTER photo is perceptually near-identical to BEFORE (dHash distance {hamming_dist}/64 — possible re-save or resize).",
                }
            )
        elif hamming_dist is not None and hamming_dist <= DHASH_SUSPICIOUS and after_sha != before_sha:
            suspicious.append(
                {
                    "code": "SIMILAR_REUSED_PHOTO_SUSPECTED",
                    "detail": f"AFTER photo is unusually similar to BEFORE (dHash distance {hamming_dist}/64). Needs human review.",
                }
            )

    if after_dhash and known_other_dhashes:
        for ref_label, other_dh in known_other_dhashes:
            dist = _hamming_hex(after_dhash, other_dh)
            if dist is not None and dist <= DHASH_NEAR_IDENTICAL:
                suspicious.append(
                    {
                        "code": "CROSS_CASE_NEAR_DUPLICATE",
                        "detail": f"AFTER photo closely resembles evidence from another case ({ref_label}, dHash distance {dist}/64).",
                    }
                )
                break

    # 4. Cropped copy detection (only when not already exact SHA-256 match)
    if before_img is not None and after_img is not None and after_sha != before_sha:
        crop_info = _detect_cropped_copy(before_img, after_img)
        crop_score = crop_info["max_ncc"]
        if crop_score >= CROP_NCC_THRESHOLD:
            suspicious.append(
                {
                    "code": "CROPPED_COPY_SUSPECTED",
                    "detail": (
                        f"High sub-image similarity detected (NCC {crop_score:.2f}, scale ~{int((crop_info['matched_scale'] or 0.7)*100)}%, "
                        f"{crop_info['direction']}) — possible cropped/zoomed copy of the same photograph."
                    ),
                }
            )

        # 5. Visual change summary
        vc = _visual_change_metrics(before_img, after_img)
        visual_change_score = vc["visual_change_score"]
        if vc["changed_pixel_pct"] >= 10.0 and crop_score < CROP_NCC_THRESHOLD:
            matched.append(
                {
                    "code": "VISIBLE_CHANGE_DETECTED",
                    "detail": (
                        f"Visible change detected ({vc['changed_pixel_pct']}% of pixels changed, "
                        f"{vc['center_zone_changed_pct']}% in the center repair zone)."
                    ),
                }
            )
            change_summary = (
                f"Approximately {vc['changed_pixel_pct']}% of the frame changed "
                f"({vc['center_zone_changed_pct']}% in the central work zone). "
                "Human reviewer must confirm this represents an actual completed repair."
            )
        else:
            change_summary = (
                f"Only {vc['changed_pixel_pct']}% of pixels differ between BEFORE and AFTER "
                "(low change or cropped copy suspected)."
            )
            if crop_score < CROP_NCC_THRESHOLD and (hamming_dist is None or hamming_dist > DHASH_SUSPICIOUS):
                uncertain.append(
                    {
                        "code": "MINIMAL_VISUAL_CHANGE",
                        "detail": f"Very small visual difference ({vc['changed_pixel_pct']}%) — ask officer for a closer angle showing the completed repair.",
                    }
                )
    elif before_bytes is None:
        uncertain.append(
            {
                "code": "MISSING_BEFORE_PHOTO",
                "detail": "No BEFORE photograph attached for side-by-side comparison — request additional evidence.",
            }
        )

    # 6. Location (GPS) verification via EXIF or hints
    after_exif = _extract_exif_metadata(after_bytes)
    before_exif = _extract_exif_metadata(before_bytes) if before_bytes else {"captured_at": None, "latitude": None, "longitude": None}

    eff_after_lat = after_lat_hint if after_lat_hint is not None else after_exif["latitude"]
    eff_after_lon = after_lon_hint if after_lon_hint is not None else after_exif["longitude"]

    if complaint_lat is not None and complaint_lon is not None and eff_after_lat is not None and eff_after_lon is not None:
        gps_distance_m = _haversine_meters(complaint_lat, complaint_lon, eff_after_lat, eff_after_lon)
        if gps_distance_m <= GPS_MATCH_METERS:
            matched.append(
                {
                    "code": "GPS_LOCATION_MATCH",
                    "detail": f"AFTER photo location is {gps_distance_m:.0f} m from the reported complaint location.",
                }
            )
        elif gps_distance_m <= GPS_UNCERTAIN_METERS:
            uncertain.append(
                {
                    "code": "GPS_DRIFT_UNCERTAIN",
                    "detail": f"AFTER photo GPS is {gps_distance_m:.0f} m from the reported location (possible urban GPS drift). Confirm landmark; NOT proof of cheating.",
                }
            )
        else:
            suspicious.append(
                {
                    "code": "LOCATION_MISMATCH",
                    "detail": f"AFTER photo location is {gps_distance_m:.0f} m ({gps_distance_m/1000:.2f} km) away from the reported complaint location.",
                }
            )
    else:
        uncertain.append(
            {
                "code": "MISSING_GPS",
                "detail": "GPS location missing on photo or complaint — ask for a location-tagged follow-up. Missing GPS does NOT prove cheating.",
            }
        )

    # 7. Timestamp verification (chronological order + fairness for missing metadata)
    eff_before_ts = ensure_utc(before_captured_at_hint or before_exif["captured_at"])
    eff_after_ts = ensure_utc(after_captured_at_hint or after_exif["captured_at"])
    sub_ts = ensure_utc(submitted_at)

    if eff_after_ts is None:
        uncertain.append(
            {
                "code": "MISSING_TIMESTAMP",
                "detail": "AFTER photo has no capture timestamp (may have been stripped by messaging app). Request timestamped evidence; this does NOT prove cheating.",
            }
        )
    else:
        if eff_before_ts is not None:
            ts_delta_min = round((eff_after_ts - eff_before_ts).total_seconds() / 60.0, 1)  # type: ignore[operator]
            if ts_delta_min < 0:
                suspicious.append(
                    {
                        "code": "TIMESTAMP_ORDER_ANOMALY",
                        "detail": f"AFTER photo timestamp is {abs(ts_delta_min):.0f} minutes EARLIER than BEFORE photo.",
                    }
                )
            else:
                matched.append(
                    {
                        "code": "TIMESTAMP_ORDER_OK",
                        "detail": f"AFTER photo captured {ts_delta_min:.0f} minutes after BEFORE photo.",
                    }
                )
        elif sub_ts is not None:
            ts_delta_min = round((eff_after_ts - sub_ts).total_seconds() / 60.0, 1)  # type: ignore[operator]
            if ts_delta_min < -5:
                suspicious.append(
                    {
                        "code": "TIMESTAMP_BEFORE_COMPLAINT",
                        "detail": f"AFTER photo timestamp is {abs(ts_delta_min):.0f} minutes EARLIER than the original complaint submission.",
                    }
                )
            else:
                matched.append(
                    {
                        "code": "TIMESTAMP_AFTER_COMPLAINT",
                        "detail": "AFTER photo timestamp is after the original complaint submission.",
                    }
                )

    # 8. Deterministic recommended outcome (AI NEVER proves repair!)
    if suspicious:
        outcome = "SEND_TO_HUMAN_REVIEW_SUSPICIOUS"
    elif uncertain:
        outcome = "REQUEST_MORE_EVIDENCE"
    else:
        outcome = "PLAUSIBLE_REPAIR_PENDING_HUMAN_REVIEW"

    summary = (
        f"{change_summary} "
        f"Matched: {len(matched)} | Suspicious: {len(suspicious)} | Uncertain: {len(uncertain)}. "
        "Note: An AI assessment alone cannot prove a repair happened — human reviewer sign-off is required."
    )

    return {
        "before_sha256": before_sha,
        "after_sha256": after_sha,
        "before_dhash": before_dhash,
        "after_dhash": after_dhash,
        "visual_change_score": visual_change_score,
        "hash_hamming_distance": hamming_dist,
        "crop_similarity_score": crop_score,
        "gps_distance_meters": gps_distance_m,
        "timestamp_delta_minutes": ts_delta_min,
        "matched": matched,
        "suspicious": suspicious,
        "uncertain": uncertain,
        "recommended_outcome": outcome,
        "explanation_summary": summary,
        "ai_proves_repair": False,
        "requires_human_reviewer": True,
    }


def run_and_persist_verification(
    db: Session,
    *,
    public_ref: str,
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
    before_evidence_id: uuid.UUID | None = None,
    after_evidence_id: uuid.UUID | None = None,
    before_captured_at: str | None = None,
    after_captured_at: str | None = None,
    after_latitude: float | None = None,
    after_longitude: float | None = None,
) -> dict[str, Any]:
    ref = _sanitize_ref(public_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)

    all_ev = db.scalars(
        select(EvidenceFile)
        .where(
            EvidenceFile.grievance_id == grv.id,
            EvidenceFile.file_kind == FileKind.IMAGE,
            EvidenceFile.deleted_at.is_(None),
        )
        .order_by(EvidenceFile.created_at.desc())
    ).all()

    after_ev = (
        next((e for e in all_ev if e.id == after_evidence_id), None)
        if after_evidence_id
        else next((e for e in all_ev if e.evidence_stage == EvidenceStage.RESOLUTION_AFTER), None)
    )
    if after_ev is None:
        raise AppError(
            message="No RESOLUTION_AFTER photo found for this grievance. Upload an after photo first.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )

    before_ev = (
        next((e for e in all_ev if e.id == before_evidence_id), None)
        if before_evidence_id
        else next(
            (e for e in all_ev if e.evidence_stage in {EvidenceStage.RESOLUTION_BEFORE, EvidenceStage.SUBMISSION} and e.id != after_ev.id),
            None,
        )
    )

    after_bytes = read_private_evidence_bytes(after_ev.storage_object_key)
    before_bytes = read_private_evidence_bytes(before_ev.storage_object_key) if before_ev else None

    # Cross-case SHA-256 & dHash reuse sets (strictly excluding this grievance's own files!)
    other_shas = set(
        db.scalars(
            select(EvidenceFile.sha256).where(
                EvidenceFile.grievance_id != grv.id,
                EvidenceFile.file_kind == FileKind.IMAGE,
                EvidenceFile.deleted_at.is_(None),
            )
        ).all()
    )
    other_verifs = db.execute(
        select(Grievance.public_reference, EvidenceVerification.after_dhash)
        .join(Grievance, Grievance.id == EvidenceVerification.grievance_id)
        .where(
            EvidenceVerification.grievance_id != grv.id,
            EvidenceVerification.after_dhash.is_not(None),
        )
        .limit(100)
    ).all()
    other_dhashes = [(r, dh) for r, dh in other_verifs if dh]

    loc = db.scalar(select(GrievanceLocation).where(GrievanceLocation.grievance_id == grv.id))
    report = analyze_photo_pair_bytes(
        before_bytes=before_bytes,
        after_bytes=after_bytes,
        complaint_lat=loc.latitude if loc else None,
        complaint_lon=loc.longitude if loc else None,
        submitted_at=grv.submitted_at,
        before_captured_at_hint=_parse_iso_dt(before_captured_at),
        after_captured_at_hint=_parse_iso_dt(after_captured_at),
        after_lat_hint=after_latitude,
        after_lon_hint=after_longitude,
        known_other_sha256s=other_shas,
        known_other_dhashes=other_dhashes,
    )

    ver = EvidenceVerification(
        grievance_id=grv.id,
        before_evidence_id=before_ev.id if before_ev else None,
        after_evidence_id=after_ev.id,
        before_sha256=report["before_sha256"],
        after_sha256=report["after_sha256"],
        before_dhash=report["before_dhash"],
        after_dhash=report["after_dhash"],
        visual_change_score=report["visual_change_score"],
        hash_hamming_distance=report["hash_hamming_distance"],
        crop_similarity_score=report["crop_similarity_score"],
        gps_distance_meters=report["gps_distance_meters"],
        timestamp_delta_minutes=report["timestamp_delta_minutes"],
        matched_json=report["matched"],
        suspicious_json=report["suspicious"],
        uncertain_json=report["uncertain"],
        recommended_outcome=report["recommended_outcome"],
        explanation_summary=report["explanation_summary"],
        ai_proves_repair=False,
        requires_human_reviewer=True,
        human_review_status="PENDING",
        created_by=actor_user.id,
    )
    db.add(ver)
    db.flush()
    db.add(
        AuditEvent(
            actor_type=(
                ActorType.DEVELOPER_MAIN_ADMIN
                if actor_role == RoleCode.DEVELOPER_MAIN_ADMIN
                else ActorType.DISTRICT_MUNICIPAL_ADMIN
            ),
            actor_id=actor_user.id,
            action="FIELD_VERIFICATION_ANALYZED",
            entity_type="evidence_verification",
            entity_id=str(ver.id),
            after_json={
                "public_reference": grv.public_reference,
                "recommended_outcome": ver.recommended_outcome,
                "matched_count": len(report["matched"]),
                "suspicious_count": len(report["suspicious"]),
                "uncertain_count": len(report["uncertain"]),
                "ai_proves_repair": False,
            },
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return _serialize_verification(ver, grv.public_reference)


def submit_human_review(
    db: Session,
    *,
    public_ref: str,
    verification_id: uuid.UUID,
    decision: str,
    reason: str,
    actor_user: User,
    actor_role: RoleCode,
    correlation_id: str,
) -> dict[str, Any]:
    ref = _sanitize_ref(public_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    ver = db.get(EvidenceVerification, verification_id)
    if ver is None or ver.grievance_id != grv.id:
        raise AppError(message="Verification record not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)

    ver.human_review_status = decision
    ver.reviewed_by = actor_user.id
    ver.reviewed_at = datetime.now(UTC)
    ver.review_reason = reason.strip()

    db.add(
        AuditEvent(
            actor_type=(
                ActorType.DEVELOPER_MAIN_ADMIN
                if actor_role == RoleCode.DEVELOPER_MAIN_ADMIN
                else (ActorType.STATE_ADMIN if actor_role == RoleCode.STATE_ADMIN else ActorType.DISTRICT_MUNICIPAL_ADMIN)
            ),
            actor_id=actor_user.id,
            action="FIELD_VERIFICATION_HUMAN_REVIEWED",
            entity_type="evidence_verification",
            entity_id=str(ver.id),
            after_json={"decision": decision, "public_reference": grv.public_reference},
            reason=reason.strip(),
            correlation_id=correlation_id,
            outcome="SUCCESS",
        )
    )
    db.commit()
    return _serialize_verification(ver, grv.public_reference)


def list_verifications_for_grievance(
    db: Session,
    *,
    public_ref: str,
    citizen_safe: bool = False,
) -> dict[str, Any]:
    ref = _sanitize_ref(public_ref)
    grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
    if grv is None:
        raise AppError(message="Grievance not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    rows = db.scalars(
        select(EvidenceVerification)
        .where(EvidenceVerification.grievance_id == grv.id)
        .order_by(EvidenceVerification.created_at.desc())
    ).all()
    items = [_serialize_verification(r, grv.public_reference, citizen_safe=citizen_safe) for r in rows]
    return {
        "public_reference": grv.public_reference,
        "latest": items[0] if items else None,
        "history": items,
        "total": len(items),
    }


def _serialize_verification(
    v: EvidenceVerification,
    public_ref: str,
    *,
    citizen_safe: bool = False,
) -> dict[str, Any]:
    return {
        "id": str(v.id),
        "public_reference": public_ref,
        "before_evidence_id": str(v.before_evidence_id) if v.before_evidence_id else None,
        "after_evidence_id": str(v.after_evidence_id) if v.after_evidence_id else None,
        "visual_change_score": v.visual_change_score,
        "hash_hamming_distance": v.hash_hamming_distance,
        "crop_similarity_score": v.crop_similarity_score,
        "gps_distance_meters": v.gps_distance_meters,
        "timestamp_delta_minutes": v.timestamp_delta_minutes,
        "matched": v.matched_json,
        "suspicious": [] if citizen_safe else v.suspicious_json,
        "uncertain": v.uncertain_json,
        "recommended_outcome": (
            "UNDER_HUMAN_REVIEW" if (citizen_safe and v.suspicious_json) else v.recommended_outcome
        ),
        "explanation_summary": (
            "Repair evidence is under human officer review."
            if (citizen_safe and v.suspicious_json)
            else v.explanation_summary
        ),
        "ai_proves_repair": False,
        "requires_human_reviewer": True,
        "human_review_status": v.human_review_status,
        "review_reason": v.review_reason,
        "reviewed_at": ensure_utc(v.reviewed_at).isoformat() if v.reviewed_at else None,
        "created_at": ensure_utc(v.created_at).isoformat() if v.created_at else None,
    }


def generate_demo_sample_photos() -> dict[str, bytes]:
    """Generate realistic synthetic JPEG sample photos for the Extension 04 Demo Check."""
    if not _PIL_AVAILABLE:
        raise AppError(
            message="Pillow is required for demo sample photo generation.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    def _to_jpeg(img: Any) -> bytes:
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=92)
        return buf.getvalue()

    # 1. BEFORE: textured asphalt road with a clear dark pothole in the center + curb/sky
    before = Image.new("RGB", (480, 320), (140, 175, 215))
    draw = ImageDraw.Draw(before)
    draw.rectangle([0, 120, 480, 320], fill=(95, 95, 98))  # asphalt road
    draw.rectangle([0, 110, 480, 125], fill=(210, 195, 160))  # curb
    for x in range(10, 470, 38):
        draw.rectangle([x, 215, x + 20, 223], fill=(235, 235, 220))  # lane markings
    # Pothole crater + crack lines
    draw.ellipse([160, 175, 320, 275], fill=(32, 28, 25), outline=(60, 52, 46), width=5)
    draw.ellipse([185, 195, 295, 255], fill=(18, 16, 15))
    draw.line([160, 225, 115, 250], fill=(40, 36, 32), width=3)
    draw.line([320, 220, 375, 240], fill=(40, 36, 32), width=3)

    # 2. AFTER (PLAUSIBLE REPAIR): same road frame, pothole freshly patched with smooth dark tar
    after_plausible = Image.new("RGB", (480, 320), (146, 180, 220))
    d2 = ImageDraw.Draw(after_plausible)
    d2.rectangle([0, 120, 480, 320], fill=(102, 102, 106))
    d2.rectangle([0, 110, 480, 125], fill=(214, 200, 165))
    for x in range(10, 470, 38):
        d2.rectangle([x, 215, x + 20, 223], fill=(242, 242, 230))
    # Fresh smooth asphalt patch + safety marker bar
    d2.rectangle([140, 165, 340, 285], fill=(168, 168, 174), outline=(120, 120, 126), width=4)
    d2.rectangle([100, 130, 130, 165], fill=(240, 125, 40))

    # 3. AFTER (REUSED): exact byte copy
    before_bytes = _to_jpeg(before)

    # 4. AFTER (CROPPED): interior 70% crop resized back to 480x320
    cropped = before.crop((72, 48, 408, 272)).resize((480, 320), Image.Resampling.LANCZOS)

    return {
        "before_pothole": before_bytes,
        "after_plausible": _to_jpeg(after_plausible),
        "after_reused": before_bytes,
        "after_cropped": _to_jpeg(cropped),
    }


def run_demo_comparison(suspicious_mode: str = "REUSED") -> dict[str, Any]:
    """Run side-by-side Demo Check comparing 1 plausible repair vs 1 suspicious photo."""
    samples = generate_demo_sample_photos()
    base_time = datetime.now(UTC) - timedelta(hours=4)
    nanded_lat, nanded_lon = 19.1383, 77.3210

    plausible = analyze_photo_pair_bytes(
        before_bytes=samples["before_pothole"],
        after_bytes=samples["after_plausible"],
        complaint_lat=nanded_lat,
        complaint_lon=nanded_lon,
        submitted_at=base_time - timedelta(hours=2),
        before_captured_at_hint=base_time,
        after_captured_at_hint=base_time + timedelta(hours=3),
        after_lat_hint=19.1384,  # ~15 m away -> MATCH
        after_lon_hint=77.3211,
    )

    if suspicious_mode == "CROPPED":
        sus_bytes = samples["after_cropped"]
        sus_lat, sus_lon = 19.1384, 77.3211
        sus_label = "Cropped Copy of Before Photo"
    elif suspicious_mode == "WRONG_LOCATION":
        sus_bytes = samples["after_plausible"]
        sus_lat, sus_lon = 19.1850, 77.3650  # ~7 km away -> LOCATION_MISMATCH
        sus_label = "Mismatched Location (~7 km away)"
    else:
        sus_bytes = samples["after_reused"]
        sus_lat, sus_lon = 19.1384, 77.3211
        sus_label = "Reused Before Photo (Exact SHA-256 Match)"

    suspicious_case = analyze_photo_pair_bytes(
        before_bytes=samples["before_pothole"],
        after_bytes=sus_bytes,
        complaint_lat=nanded_lat,
        complaint_lon=nanded_lon,
        submitted_at=base_time - timedelta(hours=2),
        before_captured_at_hint=base_time,
        after_captured_at_hint=base_time + timedelta(hours=3),
        after_lat_hint=sus_lat,
        after_lon_hint=sus_lon,
    )

    return {
        "plausible_repair": {"label": "Plausible Road Repair", **plausible},
        "suspicious_case": {"label": sus_label, "mode": suspicious_mode, **suspicious_case},
    }
