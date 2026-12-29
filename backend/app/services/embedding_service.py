"""Cross-language semantic embedding, cosine similarity & GPS Haversine helpers.

Supports Gemini `gemini-embedding-001` (primary, 768-dim MRL) and OpenAI
`text-embedding-3-small` (fallback) using Python stdlib HTTPS only, with SHA-256
caching and graceful degradation to lexical fallback.
"""

from __future__ import annotations

import hashlib
import json
import logging
import math
import threading
import urllib.error
import urllib.request
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.ai import HistoricalCaseEmbedding
from app.models.reference import DemoHistoricalGrievance

logger = logging.getLogger("janmitra.embeddings")

_MAX_CACHE = 2000
_LOCK = threading.Lock()
_CACHE: dict[str, tuple[list[float], str]] = {}


def clear_embedding_cache() -> None:
    with _LOCK:
        _CACHE.clear()


def cosine_similarity(vec_a: list[float] | None, vec_b: list[float] | None) -> float:
    """Compute cosine similarity clamped cleanly to [0.0, 1.0]."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for a, b in zip(vec_a, vec_b, strict=False):
        fa = float(a)
        fb = float(b)
        dot += fa * fb
        norm_a += fa * fa
        norm_b += fb * fb
    if norm_a <= 0.0 or norm_b <= 0.0:
        return 0.0
    raw = dot / (math.sqrt(norm_a) * math.sqrt(norm_b))
    return round(max(0.0, min(1.0, raw)), 4)


def haversine_meters(
    lat1: float | None,
    lon1: float | None,
    lat2: float | None,
    lon2: float | None,
) -> float | None:
    """Great-circle distance in meters between two optional GPS coordinates."""
    if None in (lat1, lon1, lat2, lon2):
        return None
    r_earth = 6_371_000.0
    p1 = math.radians(float(lat1))  # type: ignore[arg-type]
    p2 = math.radians(float(lat2))  # type: ignore[arg-type]
    dp = math.radians(float(lat2) - float(lat1))  # type: ignore[operator,arg-type]
    dl = math.radians(float(lon2) - float(lon1))  # type: ignore[operator,arg-type]
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))
    return round(r_earth * c, 1)


def _call_gemini_embedding(*, api_key: str, model: str, text: str, timeout: int = 6) -> list[float]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:embedContent"
    payload_dict: dict[str, Any] = {"content": {"parts": [{"text": text[:2000]}]}}
    if model.startswith("gemini-embedding"):
        # Matryoshka scaling keeps 768 dims compatible with existing stored vectors
        payload_dict["outputDimensionality"] = 768
    body = json.dumps(payload_dict).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
            "User-Agent": "JanMitra-API/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        payload = json.loads(resp.read().decode("utf-8"))
    values = (payload.get("embedding") or {}).get("values")
    if not isinstance(values, list) or not values:
        raise ValueError("Empty Gemini embedding response.")
    return [float(x) for x in values]


def _call_openai_embedding(*, api_key: str, model: str, text: str, timeout: int = 6) -> list[float]:
    url = "https://api.openai.com/v1/embeddings"
    body = json.dumps({"model": model, "input": text[:2000]}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
            "User-Agent": "JanMitra-API/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
        payload = json.loads(resp.read().decode("utf-8"))
    data = payload.get("data") or []
    values = data[0].get("embedding") if data else None
    if not isinstance(values, list) or not values:
        raise ValueError("Empty OpenAI embedding response.")
    return [float(x) for x in values]


def generate_embedding(text: str, *, timeout: int = 6) -> tuple[list[float] | None, str]:
    """Return (embedding_vector | None, model_label). Never throws on outages."""
    clean = text.strip()
    if not clean:
        return None, "empty"

    settings = get_settings()
    if not (settings.gemini_api_key or settings.openai_api_key):
        return None, "lexical_fallback"

    key_hash = hashlib.sha256(clean[:2000].encode("utf-8")).hexdigest()
    with _LOCK:
        cached = _CACHE.get(key_hash)
        if cached is not None:
            return cached

    preferred = (settings.embedding_provider or "").strip().lower()
    raw_emb_model = (settings.embedding_model or "").strip()
    if raw_emb_model == "text-embedding-004":
        raw_emb_model = ""
    gemini_model = (raw_emb_model if preferred != "openai" else "") or "gemini-embedding-001"
    openai_model = (raw_emb_model if preferred == "openai" else "") or "text-embedding-3-small"

    providers: list[tuple[str, str]] = []
    if preferred == "openai":
        if settings.openai_api_key:
            providers.append(("openai", openai_model))
        if settings.gemini_api_key:
            providers.append(("gemini", gemini_model))
    else:
        if settings.gemini_api_key:
            providers.append(("gemini", gemini_model))
        if settings.openai_api_key:
            providers.append(("openai", openai_model))

    for provider, model in providers:
        try:
            vec = (
                _call_gemini_embedding(
                    api_key=settings.gemini_api_key,
                    model=model,
                    text=clean,
                    timeout=timeout,
                )
                if provider == "gemini"
                else _call_openai_embedding(
                    api_key=settings.openai_api_key,
                    model=model,
                    text=clean,
                    timeout=timeout,
                )
            )
            label = f"{provider}:{model}"
            with _LOCK:
                if len(_CACHE) >= _MAX_CACHE:
                    oldest = next(iter(_CACHE), None)
                    if oldest is not None:
                        _CACHE.pop(oldest, None)
                _CACHE[key_hash] = (vec, label)
            return vec, label
        except (urllib.error.HTTPError, OSError, ValueError, KeyError, IndexError) as exc:
            logger.warning(
                "embedding_provider_failed provider=%s err=%s", provider, type(exc).__name__
            )
            continue

    return None, "lexical_fallback"


def persist_inbound_embedding(
    db: Session,
    *,
    source_record_id: str,
    text: str,
    vec: list[float],
    model_label: str,
) -> bool:
    """Persist derived dense vector for an inbound grievance (idempotent, zero PII)."""
    clean = text.strip()
    if not source_record_id or not clean or not vec:
        return False
    text_hash = hashlib.sha256(clean[:2000].encode("utf-8")).hexdigest()
    existing = db.scalar(
        select(HistoricalCaseEmbedding).where(
            HistoricalCaseEmbedding.source_dataset == "live_grievances",
            HistoricalCaseEmbedding.source_record_id == source_record_id,
            HistoricalCaseEmbedding.embedding_version == "v2",
            HistoricalCaseEmbedding.chunk_index == 0,
        )
    )
    if existing is not None:
        if existing.text_hash == text_hash:
            return False
        existing.text_hash = text_hash
        existing.embedding_model = model_label
        existing.embedding_json = vec
        return True
    db.add(
        HistoricalCaseEmbedding(
            source_record_id=source_record_id,
            source_dataset="live_grievances",
            text_hash=text_hash,
            embedding_model=model_label,
            embedding_version="v2",
            chunk_index=0,
            embedding_json=vec,
        )
    )
    return True


def sync_historical_embeddings(db: Session, *, limit: int = 800) -> dict[str, Any]:
    """Generate and persist derived embeddings for DemoHistoricalGrievance rows."""
    settings = get_settings()
    if not (settings.gemini_api_key or settings.openai_api_key):
        return {
            "mode": "skipped_no_embedding_key",
            "embedded_new": 0,
            "skipped_existing": 0,
            "failed": 0,
        }

    rows = db.scalars(select(DemoHistoricalGrievance).limit(limit)).all()
    existing_ids = {
        rec.source_record_id
        for rec in db.scalars(
            select(HistoricalCaseEmbedding).where(
                HistoricalCaseEmbedding.source_dataset == "mock_grievance_history",
                HistoricalCaseEmbedding.embedding_version == "v2",
            )
        ).all()
    }

    embedded_new = 0
    skipped_existing = 0
    failed = 0
    model_used = "lexical_fallback"

    for row in rows:
        if row.source_grievance_id in existing_ids:
            skipped_existing += 1
            continue
        vec, model_label = generate_embedding(row.complaint_text)
        if vec is None:
            failed += 1
            continue
        model_used = model_label
        text_hash = hashlib.sha256(row.complaint_text.encode("utf-8")).hexdigest()
        db.add(
            HistoricalCaseEmbedding(
                source_record_id=row.source_grievance_id,
                source_dataset="mock_grievance_history",
                text_hash=text_hash,
                embedding_model=model_label,
                embedding_version="v2",
                chunk_index=0,
                embedding_json=vec,
            )
        )
        embedded_new += 1

    if embedded_new > 0:
        db.commit()

    return {
        "mode": "completed" if failed == 0 else "completed_with_fallbacks",
        "model": model_used,
        "embedded_new": embedded_new,
        "skipped_existing": skipped_existing,
        "failed": failed,
    }
