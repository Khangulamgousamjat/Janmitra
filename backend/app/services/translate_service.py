"""Free dynamic translation service (Groq -> Gemini -> OpenAI fallback, SHA-256 cached).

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

_GROQ_MODELS: tuple[str, ...] = (
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
)
_DEFAULT_GEMINI_MODELS: tuple[str, ...] = (
    "gemini-flash-lite-latest",
    "gemini-3.5-flash-lite",
)
_DEFAULT_OPENAI_MODELS: tuple[str, ...] = ("gpt-4o-mini", "gpt-5.4-nano")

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
        '1. Return ONLY a valid JSON object of shape {"translations": [ ... ]} with the EXACT '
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
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start < 0 or end <= start:
            return None
        try:
            parsed = json.loads(cleaned[start : end + 1])
        except json.JSONDecodeError:
            return None

    items: list[object] | None = None
    if isinstance(parsed, dict) and isinstance(parsed.get("translations"), list):
        items = parsed["translations"]
    elif isinstance(parsed, dict) and all(str(i) in parsed for i in range(expected_len)):
        items = [parsed[str(i)] for i in range(expected_len)]
    elif isinstance(parsed, list):
        items = parsed

    if items is None or len(items) != expected_len:
        return None
    return [str(x) for x in items]


def _unique_models(*candidates: str) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for m in candidates:
        name = (m or "").strip()
        if name and name not in seen:
            seen.add(name)
            out.append(name)
    return out


def _translate_via_openai_compat(
    *,
    url: str,
    texts: list[str],
    target_lang: str,
    api_key: str,
    model: str,
    provider_label: str,
    timeout: float = 12.0,
) -> tuple[list[str] | None, str]:
    prompt = _build_prompt(texts, target_lang)
    try:
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(
                url,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": [{"role": "user", "content": prompt}],
                    "temperature": 0.1,
                    "response_format": {"type": "json_object"},
                },
            )
            if resp.status_code != 200:
                logger.warning(
                    "%s_translate_failed model=%s status=%s",
                    provider_label,
                    model,
                    resp.status_code,
                )
                return None, f"{provider_label}:{model}:http_{resp.status_code}"
            content = resp.json()["choices"][0]["message"]["content"]
            extracted = _extract_translations(content, len(texts))
            if extracted is None:
                logger.warning(
                    "%s_translate_bad_json model=%s expected=%d",
                    provider_label,
                    model,
                    len(texts),
                )
                return None, f"{provider_label}:{model}:length_mismatch"
            return extracted, "ok"
    except Exception as exc:
        logger.warning(
            "%s_translate_exc model=%s err=%s", provider_label, model, type(exc).__name__
        )
        return None, f"{provider_label}:{model}:{type(exc).__name__}"


def _translate_via_groq(texts: list[str], target_lang: str, api_key: str) -> list[str] | None:
    for model in _GROQ_MODELS:
        translated, reason = _translate_via_openai_compat(
            url="https://api.groq.com/openai/v1/chat/completions",
            texts=texts,
            target_lang=target_lang,
            api_key=api_key,
            model=model,
            provider_label="groq",
        )
        if translated is not None:
            return translated
        if "http_401" in reason or "http_403" in reason:
            break
    return None


def _translate_via_gemini(
    texts: list[str],
    target_lang: str,
    api_key: str,
    model_name: str,
) -> list[str] | None:
    prompt = _build_prompt(texts, target_lang)
    models = _unique_models(model_name, *_DEFAULT_GEMINI_MODELS)
    for model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        try:
            with httpx.Client(timeout=12.0) as client:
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
                    logger.warning(
                        "gemini_translate_failed model=%s status=%s",
                        model,
                        resp.status_code,
                    )
                    if resp.status_code in (401, 403):
                        break
                    continue
                content = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                extracted = _extract_translations(content, len(texts))
                if extracted is not None:
                    return extracted
                logger.warning(
                    "gemini_translate_bad_json model=%s expected=%d", model, len(texts)
                )
        except Exception as exc:
            logger.warning("gemini_translate_exc model=%s err=%s", model, type(exc).__name__)
    return None


def _translate_via_openai(
    texts: list[str],
    target_lang: str,
    api_key: str,
    model_name: str,
) -> list[str] | None:
    for model in _unique_models(model_name, *_DEFAULT_OPENAI_MODELS):
        translated, reason = _translate_via_openai_compat(
            url="https://api.openai.com/v1/chat/completions",
            texts=texts,
            target_lang=target_lang,
            api_key=api_key,
            model=model,
            provider_label="openai",
        )
        if translated is not None:
            return translated
        if "http_401" in reason or "http_403" in reason or "http_429" in reason:
            break
    return None


def _run_providers(
    texts: list[str],
    target_lang: TargetLang,
    *,
    groq_api_key: str,
    gemini_api_key: str,
    gemini_model: str,
    openai_api_key: str,
    openai_model: str,
) -> tuple[list[str] | None, str]:
    if groq_api_key:
        res = _translate_via_groq(texts, target_lang, groq_api_key)
        if res is not None:
            return res, "groq"

    if gemini_api_key:
        res = _translate_via_gemini(texts, target_lang, gemini_api_key, gemini_model)
        if res is not None:
            return res, "gemini"

    if openai_api_key:
        res = _translate_via_openai(texts, target_lang, openai_api_key, openai_model)
        if res is not None:
            return res, "openai"

    return None, "none"


def translate_batch(*, texts: list[str], target_lang: TargetLang) -> dict[str, object]:
    """Translates strings with SHA-256 caching and Groq -> Gemini -> OpenAI fallback."""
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

    if not settings.groq_api_key and not settings.gemini_api_key and not settings.openai_api_key:
        raise AppError(
            message="Dynamic translation is not configured on this server.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    translated, provider = _run_providers(
        missing_texts,
        target_lang,
        groq_api_key=settings.groq_api_key,
        gemini_api_key=settings.gemini_api_key,
        gemini_model=settings.gemini_model,
        openai_api_key=settings.openai_api_key,
        openai_model=settings.openai_model,
    )

    # Split-batch retry: if a large batch returned mismatched JSON count, retry in halves once.
    if translated is None and len(missing_texts) >= 6:
        mid = len(missing_texts) // 2
        left, p_left = _run_providers(
            missing_texts[:mid],
            target_lang,
            groq_api_key=settings.groq_api_key,
            gemini_api_key=settings.gemini_api_key,
            gemini_model=settings.gemini_model,
            openai_api_key=settings.openai_api_key,
            openai_model=settings.openai_model,
        )
        right, p_right = _run_providers(
            missing_texts[mid:],
            target_lang,
            groq_api_key=settings.groq_api_key,
            gemini_api_key=settings.gemini_api_key,
            gemini_model=settings.gemini_model,
            openai_api_key=settings.openai_api_key,
            openai_model=settings.openai_model,
        )
        if left is not None and right is not None:
            translated = left + right
            provider = p_left if p_left == p_right else f"{p_left}+{p_right}"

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
