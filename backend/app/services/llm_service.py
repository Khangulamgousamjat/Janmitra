"""Replaceable LLM & Langfuse Observability Adapter (Gemini primary, OpenAI fallback).

Security invariants:
- Uses Python stdlib HTTPS only (zero external SDK bloat, works identically locally & on Render).
- Never logs API keys, raw Authorization headers, or citizen PII.
- Returns strictly parsed JSON dicts validated by callers — never executes untrusted model text.
"""

from __future__ import annotations

import base64
import json
import logging
import random
import time
import urllib.error
import urllib.request
import uuid
from datetime import UTC, datetime
from typing import Any

from app.core.config import get_settings

logger = logging.getLogger("janmitra.llm")

_TRANSIENT_HTTP_CODES = frozenset({429, 500, 502, 503, 504})


def _strip_code_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        return "\n".join(lines).strip()
    return text


def _call_gemini_json(
    *,
    api_key: str,
    model: str,
    system_instruction: str,
    user_payload: str,
    timeout: int = 18,
    max_attempts: int = 2,
) -> dict[str, Any]:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = json.dumps(
        {
            "systemInstruction": {"parts": [{"text": system_instruction}]},
            "contents": [{"role": "user", "parts": [{"text": user_payload}]}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0.1,
            },
        }
    ).encode("utf-8")

    last_exc: Exception | None = None
    for attempt in range(1, max_attempts + 1):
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
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
                envelope = json.loads(resp.read().decode("utf-8"))
            candidates = envelope.get("candidates") or []
            parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
            raw_text = "".join(str(p.get("text", "")) for p in parts if isinstance(p, dict)).strip()
            if not raw_text:
                raise ValueError("Gemini returned empty response.")
            parsed = json.loads(_strip_code_fences(raw_text))
            if not isinstance(parsed, dict):
                raise ValueError("Gemini response JSON is not an object.")
            return parsed
        except urllib.error.HTTPError as exc:
            last_exc = exc
            err_body = exc.read().decode("utf-8", errors="ignore").lower()
            is_quota_hard = "insufficient_quota" in err_body or "billing" in err_body
            if exc.code in _TRANSIENT_HTTP_CODES and not is_quota_hard and attempt < max_attempts:
                time.sleep(0.4 * attempt + random.uniform(0, 0.15))
                continue
            logger.warning("gemini_http_error status=%s", exc.code)
            raise RuntimeError(f"gemini_http_{exc.code}") from exc
        except (OSError, ValueError, KeyError, IndexError) as exc:
            last_exc = exc
            logger.warning("gemini_call_failed error=%s", type(exc).__name__)
            if attempt < max_attempts and isinstance(exc, OSError):
                time.sleep(0.35 * attempt)
                continue
            raise RuntimeError(f"gemini_{type(exc).__name__}") from exc

    raise RuntimeError(f"gemini_exhausted:{type(last_exc).__name__}")


def _call_openai_compat_json(
    *,
    url: str,
    api_key: str,
    model: str,
    system_instruction: str,
    user_payload: str,
    provider_label: str,
    timeout: int = 18,
) -> dict[str, Any]:
    body = json.dumps(
        {
            "model": model,
            "response_format": {"type": "json_object"},
            "temperature": 0.1,
            "messages": [
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": user_payload},
            ],
        }
    ).encode("utf-8")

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
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
            envelope = json.loads(resp.read().decode("utf-8"))
        content = envelope["choices"][0]["message"]["content"]
        parsed = json.loads(_strip_code_fences(str(content)))
        if not isinstance(parsed, dict):
            raise ValueError(f"{provider_label} response JSON is not an object.")
        return parsed
    except urllib.error.HTTPError as exc:
        logger.warning("%s_http_error model=%s status=%s", provider_label, model, exc.code)
        raise RuntimeError(f"{provider_label}_http_{exc.code}") from exc
    except (OSError, ValueError, KeyError, IndexError) as exc:
        logger.warning(
            "%s_call_failed model=%s error=%s", provider_label, model, type(exc).__name__
        )
        raise RuntimeError(f"{provider_label}_{type(exc).__name__}") from exc


def _call_openai_json(
    *,
    api_key: str,
    model: str,
    system_instruction: str,
    user_payload: str,
    timeout: int = 18,
) -> dict[str, Any]:
    return _call_openai_compat_json(
        url="https://api.openai.com/v1/chat/completions",
        api_key=api_key,
        model=model,
        system_instruction=system_instruction,
        user_payload=user_payload,
        provider_label="openai",
        timeout=timeout,
    )


def _call_groq_json(
    *,
    api_key: str,
    model: str,
    system_instruction: str,
    user_payload: str,
    timeout: int = 12,
) -> dict[str, Any]:
    return _call_openai_compat_json(
        url="https://api.groq.com/openai/v1/chat/completions",
        api_key=api_key,
        model=model,
        system_instruction=system_instruction,
        user_payload=user_payload,
        provider_label="groq",
        timeout=timeout,
    )


_DEFAULT_GEMINI_MODEL = "gemini-flash-lite-latest"
_DEFAULT_GROQ_MODELS: tuple[str, ...] = ("qwen/qwen3.8-27b", "openai/gpt-oss-20b")


def generate_structured_json(
    *,
    system_instruction: str,
    user_payload: str,
    timeout: int = 18,
    max_attempts: int = 2,
    allow_fallback_provider: bool = True,
    prefer_fast: bool = False,
) -> tuple[dict[str, Any] | None, str, str]:
    """Call configured LLM provider and return (json_dict | None, provider_used, model_used).

    Fallback chain prefers configured provider, then Groq (free/fast), Gemini, and OpenAI.
    Strictly never throws on provider outages — returns (None, 'deterministic_fallback',
    'rule-engine-v1') so callers degrade cleanly and accurately label the engine used.
    """
    settings = get_settings()
    preferred = (settings.llm_provider or "").strip().lower()
    gemini_model = (settings.gemini_model or "").strip() or _DEFAULT_GEMINI_MODEL
    openai_model = (settings.openai_model or "").strip() or "gpt-4o-mini"

    def _add_gemini(dest: list[tuple[str, str]]) -> None:
        if settings.gemini_api_key:
            dest.append(("gemini", gemini_model))
            if gemini_model != _DEFAULT_GEMINI_MODEL and allow_fallback_provider:
                dest.append(("gemini", _DEFAULT_GEMINI_MODEL))

    def _add_groq(dest: list[tuple[str, str]]) -> None:
        if settings.groq_api_key:
            for gm in _DEFAULT_GROQ_MODELS:
                dest.append(("groq", gm))

    def _add_openai(dest: list[tuple[str, str]]) -> None:
        if settings.openai_api_key:
            dest.append(("openai", openai_model))

    providers: list[tuple[str, str]] = []
    if prefer_fast and settings.groq_api_key:
        # Interactive UI actions (e.g. Auto-Structure Draft) prefer sub-second Groq LPU first,
        # falling back cleanly to Gemini / OpenAI if unavailable.
        _add_groq(providers)
        if allow_fallback_provider:
            _add_gemini(providers)
            _add_openai(providers)
    elif preferred == "openai":
        _add_openai(providers)
        if allow_fallback_provider:
            _add_groq(providers)
            _add_gemini(providers)
    elif preferred == "groq":
        _add_groq(providers)
        if allow_fallback_provider:
            _add_gemini(providers)
            _add_openai(providers)
    else:
        _add_gemini(providers)
        if allow_fallback_provider:
            _add_groq(providers)
            _add_openai(providers)

    for provider, model in providers:
        try:
            if provider == "gemini":
                parsed = _call_gemini_json(
                    api_key=settings.gemini_api_key,
                    model=model,
                    system_instruction=system_instruction,
                    user_payload=user_payload,
                    timeout=timeout,
                    max_attempts=max_attempts,
                )
            elif provider == "groq":
                parsed = _call_groq_json(
                    api_key=settings.groq_api_key,
                    model=model,
                    system_instruction=system_instruction,
                    user_payload=user_payload,
                    timeout=timeout,
                )
            else:
                parsed = _call_openai_json(
                    api_key=settings.openai_api_key,
                    model=model,
                    system_instruction=system_instruction,
                    user_payload=user_payload,
                    timeout=timeout,
                )
            return parsed, provider, model
        except RuntimeError:
            continue

    return None, "deterministic_fallback", "rule-engine-v1"


def emit_langfuse_trace(
    *,
    trace_id: str,
    name: str,
    metadata: dict[str, Any],
    output_summary: dict[str, Any],
    input_summary: dict[str, Any] | None = None,
    spans: list[dict[str, Any]] | None = None,
    tags: list[str] | None = None,
    generation: dict[str, Any] | None = None,
) -> bool:
    """Best-effort HTTPS trace + per-span push to Langfuse (zero PII; never fails pipeline)."""
    settings = get_settings()
    if not settings.observability_configured:
        return False

    base = settings.langfuse_host.rstrip("/")
    # Guard against accidental /project/... suffix in LANGFUSE_HOST env var.
    if "/project/" in base:
        base = base.split("/project/", 1)[0].rstrip("/")
    auth_raw = f"{settings.langfuse_public_key}:{settings.langfuse_secret_key}".encode()
    auth_hdr = "Basic " + base64.b64encode(auth_raw).decode("ascii")

    def _iso_z(val: Any, fallback: str) -> str:
        s = str(val or fallback).strip()
        if not s:
            return fallback
        if s.endswith("+00:00"):
            return s[:-6] + "Z"
        return s

    now_iso = datetime.now(UTC).isoformat().replace("+00:00", "Z")

    batch: list[dict[str, Any]] = [
        {
            "id": str(uuid.uuid4()),
            "timestamp": now_iso,
            "type": "trace-create",
            "body": {
                "id": trace_id,
                "name": name,
                "timestamp": now_iso,
                "input": input_summary or {},
                "metadata": metadata,
                "output": output_summary,
                "tags": tags or ["janmitra", "agentic-redressal", "ai-system"],
            },
        }
    ]

    for span in spans or []:
        span_id = str(span.get("id") or uuid.uuid4())
        event_body: dict[str, Any] = {
            "id": span_id,
            "traceId": trace_id,
            "name": str(span.get("name") or "agent_step"),
            "startTime": _iso_z(span.get("start_time"), now_iso),
            "endTime": _iso_z(span.get("end_time"), now_iso),
            "input": span.get("input") or {},
            "output": span.get("output") or {},
            "metadata": span.get("metadata") or {},
            "level": str(span.get("level") or "DEFAULT"),
        }
        if span.get("parent_id"):
            event_body["parentObservationId"] = str(span["parent_id"])
        batch.append(
            {
                "id": str(uuid.uuid4()),
                "timestamp": now_iso,
                "type": "span-create",
                "body": event_body,
            }
        )

    if generation:
        gen_body: dict[str, Any] = {
            "id": str(generation.get("id") or uuid.uuid4()),
            "traceId": trace_id,
            "name": str(generation.get("name") or "llm_structured_classification"),
            "model": str(generation.get("model") or "rule-engine-v1"),
            "startTime": _iso_z(generation.get("start_time"), now_iso),
            "endTime": _iso_z(generation.get("end_time"), now_iso),
            "input": generation.get("input") or {},
            "output": generation.get("output") or {},
            "metadata": generation.get("metadata") or {},
        }
        if generation.get("parent_id"):
            gen_body["parentObservationId"] = str(generation["parent_id"])
        batch.append(
            {
                "id": str(uuid.uuid4()),
                "timestamp": now_iso,
                "type": "generation-create",
                "body": gen_body,
            }
        )

    payload = json.dumps({"batch": batch}).encode("utf-8")

    req = urllib.request.Request(
        f"{base}/api/public/ingestion",
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": auth_hdr,
            "User-Agent": "JanMitra-API/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:  # noqa: S310
            raw_body = resp.read().decode("utf-8", errors="ignore")
            if not (200 <= resp.status < 300):
                logger.warning(
                    "langfuse_emit_rejected status=%s body=%s",
                    resp.status,
                    raw_body[:300],
                )
                return False
            try:
                parsed = json.loads(raw_body) if raw_body else {}
            except ValueError:
                parsed = {}
            errors = parsed.get("errors") if isinstance(parsed, dict) else None
            successes = parsed.get("successes") if isinstance(parsed, dict) else None
            if errors:
                logger.warning(
                    "langfuse_emit_partial_errors status=%s ok=%s err_count=%s first=%s",
                    resp.status,
                    len(successes or []),
                    len(errors),
                    str(errors[0])[:250],
                )
                return bool(successes)
            return True
    except urllib.error.HTTPError as exc:
        err_body = ""
        try:
            err_body = exc.read().decode("utf-8", errors="ignore")[:300]
        except OSError:
            pass
        logger.warning(
            "langfuse_emit_http_error status=%s host=%s body=%s",
            exc.code,
            base,
            err_body,
        )
        return False
    except OSError as exc:
        logger.warning("langfuse_emit_skipped host=%s error=%s", base, type(exc).__name__)
        return False
