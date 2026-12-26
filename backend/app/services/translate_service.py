"""Free dynamic translation service (Groq Llama 3.1 primary, Gemini fallback, cached).

Powers on-demand EN / HI / MR translation for complaints, announcements, and policy content.
Preserves Grievance IDs (GRV-...), numbers, URLs, emails, and storage key names verbatim.
"""

import hashlib
import json
import logging
import threading
from typing import Literal

import httpx

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode

logger = logging.getLogger("janmitra.translate")

TargetLang = Literal["en", "hi", "mr"]

_LANG_NAMES: dict[str, str] = {
    "en": "English",
    "hi": "Hindi (Devanagari script)",
    "mr": "Marathi (Devanagari script)",
}

_MAX_CACHE_ENTRIES = 4000
_CACHE_LOCK = threading.Lock()
_CACHE: dict[str, str] = {}


def clear_translation_cache() -> None:
    """Clears in-memory translation cache (used by tests)."""
    with _CACHE_LOCK:
        _CACHE.clear()


def _cache_key(target_lang: str, text: str) -> str:
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()
    return f"{target_lang}:{digest}"


def _build_prompt(texts: list[str], target_lang: str) -> str:
    lang_label = _LANG_NAMES.get(target_lang, "English")
    numbered = json.dumps(texts, ensure_ascii=False)
    return (
        f"Translate every string in the JSON array below accurately into {lang_label}.\n"
        "Rules:\n"
        "1. Return ONLY a valid JSON object of shape {\"translations\": [ ... ]} with the EXACT "
        f"same length ({len(texts)} items) and order.\n"
        "2. Preserve IDs (like GRV-2026-...), numbers, URLs, emails, HTTP codes, and code "
        "identifiers (like janmitra_theme_v1, jm_session, SecureStore, AsyncStorage) unchanged.\n"
        "3. Use clear, formal civic tone suitable for an Indian public grievance portal.\n"
        "4. Do NOT add markdown fences or extra commentary.\n\n"
        f"Input JSON array:\n{numbered}"
    )


def _extract_translations(raw_content: str, expected_len: int) -> list[str] | None:
    cleaned = raw_content.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`").strip()
        if cleaned.lower().startswith("json"):
            cleaned = cleaned[4:].strip()
    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError:
        return None
    if isinstance(parsed, dict) and isinstance(parsed.get("translations"), list):
        items = parsed["translations"]
    elif isinstance(parsed, list):
        items = parsed
    else:
        return None
    if len(items) != expected_len:
        return None
    return [str(x) for x in items]


def _translate_via_groq(texts: list[str], target_lang: str, api_key: str) -> list[str] | None:
    prompt = _build_prompt(texts, target_lang)
    try:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "llama-3.1-8b-instant",
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.1,
                    "response_format": {"type": "json_object"},
                },
            )
            if resp.status_code != 200:
                logger.warning("groq_translate_failed status=%s", resp.status_code)
                return None
            content = resp.json()["choices"][0]["message"]["content"]
            return _extract_translations(content, len(texts))
    except Exception as exc:
        logger.warning("groq_translate_exc=%s", type(exc).__name__)
        return None


def _translate_via_gemini(
    texts: list[str],
    target_lang: str,
    api_key: str,
    model_name: str,
) -> list[str] | None:
    prompt = _build_prompt(texts, target_lang)
    model = model_name or "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    try:
        with httpx.Client(timeout=25.0) as client:
            resp = client.post(
                url,
                headers={
                    "x-goog-api-key": api_key,
                    "Content-Type": "application/json",
                },
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.1,
                        "responseMimeType": "application/json",
                    },
                },
            )
            if resp.status_code != 200:
                logger.warning("gemini_translate_failed status=%s", resp.status_code)
                return None
            content = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            return _extract_translations(content, len(texts))
    except Exception as exc:
        logger.warning("gemini_translate_exc=%s", type(exc).__name__)
        return None


def translate_batch(*, texts: list[str], target_lang: TargetLang) -> dict[str, object]:
    """Translates a list of strings with SHA-256 caching and Groq -> Gemini fallback."""
    settings = get_settings()
    if not texts:
        return {"translations": [], "provider": "cache", "cached_count": 0}

    results: list[str | None] = [None] * len(texts)
    missing_indices: list[int] = []
    missing_texts: list[str] = []
    cached_count = 0

    with _CACHE_LOCK:
        for idx, text in enumerate(texts):
            if not text.strip():
                results[idx] = text
                cached_count += 1
                continue
            key = _cache_key(target_lang, text)
            hit = _CACHE.get(key)
            if hit is not None:
                results[idx] = hit
                cached_count += 1
            else:
                missing_indices.append(idx)
                missing_texts.append(text)

    if not missing_texts:
        return {
            "translations": [r if r is not None else "" for r in results],
            "provider": "cache",
            "cached_count": cached_count,
        }

    if not settings.groq_api_key and not settings.gemini_api_key:
        raise AppError(
            message="Dynamic translation is not configured on this server.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    translated: list[str] | None = None
    provider = "none"

    if settings.groq_api_key:
        translated = _translate_via_groq(missing_texts, target_lang, settings.groq_api_key)
        if translated is not None:
            provider = "groq"

    if translated is None and settings.gemini_api_key:
        translated = _translate_via_gemini(
            missing_texts,
            target_lang,
            settings.gemini_api_key,
            settings.gemini_model,
        )
        if translated is not None:
            provider = "gemini"

    if translated is None:
        raise AppError(
            message="Translation service is temporarily unavailable. Please retry shortly.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    with _CACHE_LOCK:
        if len(_CACHE) + len(missing_texts) > _MAX_CACHE_ENTRIES:
            _CACHE.clear()
        for pos, idx in enumerate(missing_indices):
            val = translated[pos]
            results[idx] = val
            _CACHE[_cache_key(target_lang, texts[idx])] = val

    return {
        "translations": [r if r is not None else "" for r in results],
        "provider": provider,
        "cached_count": cached_count,
    }
