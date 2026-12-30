import time
import uuid
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agents.pipeline import (
    get_agent_run_detail,
    get_agent_run_details_batch,
    redact_trace_for_public,
)
from app.api.deps import AuthContext, require_roles
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.db.enums import RoleCode
from app.db.seed.csv_loader import NANDED_TALUKAS, load_categories_csv, load_departments_csv
from app.db.session import get_db, get_session_factory
from app.models.ai import AiRun
from app.models.governance import PortalAnnouncement, PortalAsset, PortalLeadership
from app.models.grievance import Grievance
from app.models.identity import Department, Jurisdiction
from app.models.reference import Category, CategoryPolicyVersion
from app.services.captcha_service import get_public_security_config
from app.services.translate_service import translate_batch

router = APIRouter(prefix="/public", tags=["public"])

# Short-lived in-memory cache for nearly-static public reference data (drops 1-2s DB hits to ~0ms).
_PUBLIC_CACHE_TTL_SECONDS = 60.0
_PUBLIC_CACHE: dict[str, tuple[float, Any]] = {}


def invalidate_public_ref_cache(key: str | None = None) -> None:
    """Invalidate cached public reference payloads after admin edits."""
    if key is None:
        _PUBLIC_CACHE.clear()
    else:
        _PUBLIC_CACHE.pop(key, None)


def _public_cache_get(key: str) -> Any | None:
    hit = _PUBLIC_CACHE.get(key)
    if hit is not None and hit[0] > time.monotonic():
        return hit[1]
    return None


def _public_cache_set(key: str, value: Any) -> Any:
    _PUBLIC_CACHE[key] = (time.monotonic() + _PUBLIC_CACHE_TTL_SECONDS, value)
    return value

_MOCK_ROOT = Path(__file__).resolve().parents[4] / "Test_Cases" / "Sample_Test_Data"
MOCK_DATA_DIR = (
    _MOCK_ROOT
    if (_MOCK_ROOT / "department_directory.csv").is_file()
    else (_MOCK_ROOT / "old data")
)

DEFAULT_PORTAL_ASSETS: list[dict[str, Any]] = [
    {
        "asset_key": "india_emblem",
        "asset_path": "/assets/brand/india-emblem.png",
        "alt_text_en": "Government of India Emblem",
        "authorised_for_prod": False,
    },
    {
        "asset_key": "maharashtra_seal",
        "asset_path": "/assets/brand/maharashtra-seal.png",
        "alt_text_en": "Government of Maharashtra Seal",
        "authorised_for_prod": False,
    },
    {
        "asset_key": "red_fort_banner",
        "asset_path": "/assets/brand/red-fort-banner.jpg",
        "alt_text_en": "Red Fort (Lal Qila) hero banner",
        "authorised_for_prod": False,
    },
]

DEFAULT_PORTAL_LEADERSHIP: list[dict[str, Any]] = [
    {
        "slot_key": "pm_india",
        "office_en": "Hon'ble Prime Minister of India",
        "leader_name": "Shri Narendra Modi",
        "organization_en": "Government of India",
        "portrait_asset_path": "/assets/brand/leader-pm-india.jpg",
        "display_order": 1,
        "authorised_for_prod": False,
    },
    {
        "slot_key": "cm_maharashtra",
        "office_en": "Hon'ble Chief Minister of Maharashtra",
        "leader_name": "Shri Devendra Fadnavis",
        "organization_en": "Government of Maharashtra",
        "portrait_asset_path": "/assets/brand/leader-cm-maharashtra.jpg",
        "display_order": 2,
        "authorised_for_prod": False,
    },
]

DEFAULT_ANNOUNCEMENTS: list[dict[str, Any]] = [
    {
        "id": "demo-welcome-1",
        "badge_label_en": "Latest Updates",
        "badge_label_hi": "ताज़ा अपडेट",
        "badge_label_mr": "ताज्या घडामोडी",
        "message_en": (
            "JanMitra AI Demo Prototype: Submit grievances in English, Hindi, or Marathi — "
            "Guests can upload up to 10 photos, 3 MP4 videos, and 3 PDFs with zero login blockage."
        ),
        "message_hi": (
            "जनमित्र एआई डेमो प्रोटोटाइप: बिना लॉगिन के 10 फ़ोटो, 3 MP4 वीडियो और "
            "3 PDF साक्ष्य के साथ शिकायत दर्ज करें।"
        ),
        "message_mr": (
            "जनमित्र एआय डेमो प्रोटोटाइप: लॉगिन न करताही 10 फोटो, 3 MP4 व्हिडिओ आणि "
            "3 PDF पुराव्यांसह तक्रार नोंदवा."
        ),
        "link_url": "/help",
        "is_pinned": True,
    },
    {
        "id": "demo-welcome-2",
        "badge_label_en": "Latest Updates",
        "badge_label_hi": "ताज़ा अपडेट",
        "badge_label_mr": "ताज्या घडामोडी",
        "message_en": (
            "Track any submitted complaint anytime using your unique Grievance ID — "
            "no OTP and no mobile-number lookup required."
        ),
        "message_hi": "अपनी यूनिक शिकायत आईडी से कभी भी स्थिति देखें — बिना OTP या मोबाइल नंबर के।",
        "message_mr": "तुमच्या युनिक तक्रार आयडीद्वारे कधीही स्थिती तपासा — OTP शिवाय.",
        "link_url": "/help#tracking",
        "is_pinned": False,
    },
]


@lru_cache
def _cached_csv_departments() -> tuple[dict[str, Any], ...]:
    res = load_departments_csv(MOCK_DATA_DIR / "department_directory.csv")
    # Public allowlist ONLY — NEVER expose demo emails or webhook IDs!
    return tuple(
        {
            "department_id": row["source_department_id"],
            "name": row["name"],
            "service_scope": row["service_scope"],
            "jurisdiction_type": row["jurisdiction_type"],
            "is_mock_data": True,
        }
        for row in res.valid_rows
    )


@lru_cache
def _cached_csv_categories() -> tuple[dict[str, Any], ...]:
    dept_ids = {d["department_id"] for d in _cached_csv_departments()}
    res = load_categories_csv(MOCK_DATA_DIR / "grievance_category_master.csv", dept_ids)
    return tuple(
        {
            "category_id": row["source_category_id"],
            "category_name": row["category_name"],
            "subcategory_name": row["subcategory_name"],
            "department_id": row["responsible_source_department_id"],
            "sla_days": row["sla_days"],
            "sensitive": row["sensitive"],
            "identity_hiding": row["identity_hiding"],
            "default_priority": row["default_priority"].value,
            "auto_resolution_allowed": row["auto_resolution_allowed"],
        }
        for row in res.valid_rows
    )


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


@router.get("/departments")
def list_public_departments(request: Request, response: Response) -> dict[str, Any]:
    """Public directory of departments (zero private emails, phone numbers, or webhook IDs)."""
    settings = get_settings()
    response.headers["Cache-Control"] = "public, max-age=30, stale-while-revalidate=120"
    cached = _public_cache_get("departments")
    if cached is not None:
        items, source = cached
    elif settings.database_url:
        factory = get_session_factory()
        with factory() as db:
            rows = db.scalars(
                select(Department)
                .where(Department.active.is_(True))
                .order_by(Department.source_department_id)
            ).all()
            items = [
                {
                    "department_id": r.source_department_id,
                    "name": r.name,
                    "service_scope": r.service_scope,
                    "jurisdiction_type": r.jurisdiction_type,
                    "is_mock_data": r.is_mock_data,
                }
                for r in rows
            ]
            source = "database"
        _public_cache_set("departments", (items, source))
    else:
        items = list(_cached_csv_departments())
        source = "csv_reference"
        _public_cache_set("departments", (items, source))

    return make_success_response(
        data={"items": items, "total": len(items), "source": source},
        message="Public departments loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@router.get("/categories")
def list_public_categories(request: Request, response: Response) -> dict[str, Any]:
    """Authoritative category master (read-only public reference)."""
    settings = get_settings()
    response.headers["Cache-Control"] = "public, max-age=30, stale-while-revalidate=120"
    cached = _public_cache_get("categories")
    if cached is not None:
        items, source = cached
    elif settings.database_url:
        factory = get_session_factory()
        with factory() as db:
            rows = db.execute(
                select(Category, CategoryPolicyVersion, Department.source_department_id)
                .join(CategoryPolicyVersion, CategoryPolicyVersion.category_id == Category.id)
                .join(Department, Department.id == Category.responsible_department_id)
                .where(Category.active.is_(True), CategoryPolicyVersion.effective_to.is_(None))
                .order_by(Category.source_category_id)
            ).all()
            items = [
                {
                    "category_id": cat.source_category_id,
                    "category_name": cat.category_name,
                    "subcategory_name": cat.subcategory_name,
                    "department_id": dept_code,
                    "sla_days": pol.sla_days,
                    "sensitive": pol.sensitive,
                    "identity_hiding": pol.identity_hiding,
                    "default_priority": pol.default_priority.value,
                    "auto_resolution_allowed": pol.auto_resolution_allowed,
                }
                for cat, pol, dept_code in rows
            ]
            source = "database"
        _public_cache_set("categories", (items, source))
    else:
        items = list(_cached_csv_categories())
        source = "csv_reference"
        _public_cache_set("categories", (items, source))

    return make_success_response(
        data={"items": items, "total": len(items), "source": source},
        message="Public categories loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@router.get("/announcements")
def list_public_announcements(request: Request, response: Response) -> dict[str, Any]:
    """Active scrolling ticker updates (writable ONLY by state_admin & developer_main_admin)."""
    settings = get_settings()
    response.headers["Cache-Control"] = "public, max-age=15, stale-while-revalidate=60"
    cached = _public_cache_get("announcements")
    if cached is not None:
        items, source = cached
    elif settings.database_url:
        now = datetime.now(UTC)
        factory = get_session_factory()
        with factory() as db:
            rows = db.scalars(
                select(PortalAnnouncement)
                .where(
                    PortalAnnouncement.is_active.is_(True),
                    PortalAnnouncement.starts_at <= now,
                    (PortalAnnouncement.ends_at.is_(None)) | (PortalAnnouncement.ends_at >= now),
                )
                .order_by(
                    PortalAnnouncement.is_pinned.desc(),
                    PortalAnnouncement.display_order.asc(),
                )
            ).all()
            items = [
                {
                    "id": str(r.id),
                    "badge_label_en": r.badge_label_en,
                    "badge_label_hi": r.badge_label_hi,
                    "badge_label_mr": r.badge_label_mr,
                    "message_en": r.message_en,
                    "message_hi": r.message_hi,
                    "message_mr": r.message_mr,
                    "link_url": r.link_url,
                    "is_pinned": r.is_pinned,
                }
                for r in rows
            ]
            source = "database"
        _public_cache_set("announcements", (items, source))
    else:
        items = DEFAULT_ANNOUNCEMENTS
        source = "demo_default"
        _public_cache_set("announcements", (items, source))

    return make_success_response(
        data={"items": items, "total": len(items), "source": source},
        message="Public announcements loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@router.get("/portal-config")
def get_public_portal_config(request: Request, response: Response) -> dict[str, Any]:
    """Configurable brand assets & PM/CM leadership slots (APR-048, APR-052)."""
    settings = get_settings()
    response.headers["Cache-Control"] = "public, max-age=30, stale-while-revalidate=120"
    cached = _public_cache_get("portal-config")
    if cached is not None:
        assets, leadership, source = cached
    elif settings.database_url:
        factory = get_session_factory()
        with factory() as db:
            assets = [
                {
                    "asset_key": a.asset_key,
                    "asset_path": a.asset_path,
                    "alt_text_en": a.alt_text_en,
                    "authorised_for_prod": a.authorised_for_prod,
                }
                for a in db.scalars(
                    select(PortalAsset).where(PortalAsset.is_active.is_(True))
                ).all()
            ]
            leadership = [
                {
                    "slot_key": item.slot_key,
                    "office_en": item.office_en,
                    "leader_name": item.leader_name,
                    "organization_en": item.organization_en,
                    "portrait_asset_path": item.portrait_asset_path,
                    "display_order": item.display_order,
                    "authorised_for_prod": item.authorised_for_prod,
                }
                for item in db.scalars(
                    select(PortalLeadership)
                    .where(PortalLeadership.is_active.is_(True))
                    .order_by(PortalLeadership.display_order.asc())
                ).all()
            ]
            source = "database"
        _public_cache_set("portal-config", (assets, leadership, source))
    else:
        assets = DEFAULT_PORTAL_ASSETS
        leadership = DEFAULT_PORTAL_LEADERSHIP
        source = "demo_default"
        _public_cache_set("portal-config", (assets, leadership, source))

    return make_success_response(
        data={
            "assets": assets,
            "leadership": leadership,
            "source": source,
            "profile": settings.app_profile,
        },
        message="Portal configuration loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


class TranslateRequest(BaseModel):
    texts: list[str] = Field(min_length=1, max_length=40)
    target_lang: Literal["en", "hi", "mr"]

    @field_validator("texts")
    @classmethod
    def _validate_texts(cls, values: list[str]) -> list[str]:
        total = 0
        for item in values:
            if len(item) > 2000:
                raise ValueError("Each text item must be 2000 characters or fewer.")
            total += len(item)
        if total > 12000:
            raise ValueError("Combined translation request must not exceed 12,000 characters.")
        return values


@router.post("/translate")
def translate_public_texts(payload: TranslateRequest, request: Request) -> dict[str, Any]:
    """Free on-demand dynamic EN/HI/MR translation (Groq Llama 3.1 -> Gemini fallback, cached)."""
    settings = get_settings()
    try:
        data = translate_batch(texts=payload.texts, target_lang=payload.target_lang)
    except AppError:
        raise
    except Exception as exc:
        raise AppError(
            message="Translation service is temporarily unavailable.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc
    return make_success_response(
        data=data,
        message="Texts translated.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@router.get("/security-config")
async def get_security_config(request: Request) -> dict[str, Any]:
    """Public non-secret WAF/RateLimit/CAPTCHA config for Web & Mobile auto-sync."""
    settings = get_settings()
    return make_success_response(
        data=get_public_security_config(),
        message="Security configuration loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@router.get("/jurisdictions")
def list_public_jurisdictions(request: Request, response: Response) -> dict[str, Any]:
    """Hierarchical State -> District -> Taluka lookup for grievance intake forms."""
    settings = get_settings()
    response.headers["Cache-Control"] = "public, max-age=30, stale-while-revalidate=120"
    cached = _public_cache_get("jurisdictions")
    if cached is not None:
        items, source = cached
    elif settings.database_url:
        factory = get_session_factory()
        with factory() as db:
            rows = db.scalars(
                select(Jurisdiction)
                .where(Jurisdiction.active.is_(True))
                .order_by(Jurisdiction.source_code)
            ).all()
            items = [
                {
                    "code": r.source_code,
                    "name": r.name,
                    "type": r.type.value,
                    "parent_code": None,
                }
                for r in rows
            ]
            source = "database"
        _public_cache_set("jurisdictions", (items, source))
    else:
        items = [
            {"code": "IN-MH", "name": "Maharashtra", "type": "STATE", "parent_code": None},
            {
                "code": "IN-MH-NANDED",
                "name": "Nanded",
                "type": "DISTRICT",
                "parent_code": "IN-MH",
            },
            *[
                {
                    "code": f"IN-MH-NANDED-{name.upper()}",
                    "name": name,
                    "type": "TALUKA",
                    "parent_code": "IN-MH-NANDED",
                }
                for name in NANDED_TALUKAS
            ],
        ]
        source = "reference_default"
        _public_cache_set("jurisdictions", (items, source))

    return make_success_response(
        data={"items": items, "total": len(items), "source": source},
        message="Public jurisdictions loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@router.get("/traces")
def list_public_agent_traces(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    _ctx: Annotated[
        AuthContext,
        Depends(
            require_roles(
                RoleCode.DISTRICT_MUNICIPAL_ADMIN,
                RoleCode.STATE_ADMIN,
                RoleCode.DEVELOPER_MAIN_ADMIN,
            )
        ),
    ],
    limit: Annotated[int, Query(ge=1, le=30)] = 15,
    include_details: Annotated[bool, Query()] = False,
) -> dict[str, Any]:
    """Staff-only read-only AI trace feed (hidden from public and citizen accounts)."""
    settings = get_settings()
    items: list[dict[str, Any]] = []
    rows = list(db.scalars(select(AiRun).order_by(AiRun.started_at.desc()).limit(limit)).all())
    grv_ids = list({r.grievance_id for r in rows if r.grievance_id})
    grvs_by_id = (
        {
            g.id: g
            for g in db.scalars(select(Grievance).where(Grievance.id.in_(grv_ids))).all()
        }
        if grv_ids
        else {}
    )
    details_by_id = get_agent_run_details_batch(db, rows, grvs_by_id=grvs_by_id)
    for r in rows:
        raw_detail = details_by_id.get(r.id)
        if raw_detail is None:
            continue
        grv = grvs_by_id.get(r.grievance_id) if r.grievance_id else None
        detail = redact_trace_for_public(raw_detail)
        entry: dict[str, Any] = {
            "id": detail["id"],
            "grievance_public_reference": (
                grv.public_reference if grv else detail["grievance_public_reference"]
            ),
            "workflow_version": detail["workflow_version"],
            "provider": detail["provider"],
            "model": detail["model"],
            "status": detail["status"],
            "started_at": detail["started_at"],
            "completed_at": detail["completed_at"],
            "redacted_for_privacy": detail["redacted_for_privacy"],
            "adversarial_defense": detail.get("adversarial_defense"),
            "policy_decision": (detail.get("policy_gate") or {}).get("decision"),
            "rag_hits_count": len(detail.get("rag_retrievals") or []),
            "retrieval_method": detail.get("retrieval_method"),
            "autonomous_action_outcome": detail.get("autonomous_action_outcome"),
            "trace_id": detail.get("trace_id"),
            "trace_url": detail.get("trace_url"),
            "ai_actor_log": detail.get("ai_actor_log"),
        }
        if include_details:
            entry["detail"] = detail
        items.append(entry)
    return make_success_response(
        data={
            "items": items,
            "total": len(items),
            "observability_configured": settings.observability_configured,
            "observability_message": (
                "Langfuse connected — live per-span traces active."
                if settings.observability_configured
                else "Observability not configured"
            ),
            "privacy_policy": (
                "Authorised staff view. Sensitive and identity-hidden case text remains redacted."
            ),
        },
        message="Staff agent traces loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@router.get("/traces/{run_id}")
def get_public_agent_trace(
    run_id: str,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    _ctx: Annotated[
        AuthContext,
        Depends(
            require_roles(
                RoleCode.DISTRICT_MUNICIPAL_ADMIN,
                RoleCode.STATE_ADMIN,
                RoleCode.DEVELOPER_MAIN_ADMIN,
            )
        ),
    ],
) -> dict[str, Any]:
    """Staff-only read-only 5-stage pipeline & handoff trace detail."""
    settings = get_settings()
    try:
        parsed_id = uuid.UUID(run_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid trace run ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    try:
        detail = get_agent_run_detail(db, parsed_id)
    except ValueError as exc:
        raise AppError(
            message="Trace run not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        ) from exc
    safe_detail = redact_trace_for_public(detail)
    return make_success_response(
        data=safe_detail,
        message="Staff redacted agent trace loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )
