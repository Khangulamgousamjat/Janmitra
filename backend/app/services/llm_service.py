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


def _call_openai_json(
    *,
    api_key: str,
    model: str,
    system_instruction: str,
    user_payload: str,
    timeout: int = 18,
) -> dict[str, Any]:
    url = "https://api.openai.com/v1/chat/completions"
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
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
            envelope = json.loads(resp.read().decode("utf-8"))
        content = envelope["choices"][0]["message"]["content"]
        parsed = json.loads(_strip_code_fences(str(content)))
        if not isinstance(parsed, dict):
            raise ValueError("OpenAI response JSON is not an object.")
        return parsed
    except urllib.error.HTTPError as exc:
        logger.warning("openai_http_error status=%s", exc.code)
        raise RuntimeError(f"openai_http_{exc.code}") from exc
    except (OSError, ValueError, KeyError, IndexError) as exc:
        logger.warning("openai_call_failed error=%s", type(exc).__name__)
        raise RuntimeError(f"openai_{type(exc).__name__}") from exc


def generate_structured_json(
    *,
    system_instruction: str,
    user_payload: str,
    timeout: int = 18,
    max_attempts: int = 2,
    allow_fallback_provider: bool = True,
) -> tuple[dict[str, Any] | None, str, str]:
    """Call configured LLM provider and return (json_dict | None, provider_used, model_used).

    Strictly never throws on provider outages — returns (None, 'deterministic_fallback',
    'rule-engine-v1') so callers degrade cleanly and accurately label the engine used.
    """
    settings = get_settings()
    preferred = (settings.llm_provider or "").strip().lower()
    gemini_model = (settings.gemini_model or "").strip() or "gemini-2.5-flash"
    openai_model = (settings.openai_model or "").strip() or "gpt-4o-mini"

    providers: list[tuple[str, str]] = []
    if preferred == "openai":
        if settings.openai_api_key:
            providers.append(("openai", openai_model))
        if allow_fallback_provider and settings.gemini_api_key:
            providers.append(("gemini", gemini_model))
    else:
        if settings.gemini_api_key:
            providers.append(("gemini", gemini_model))
        if allow_fallback_provider and settings.openai_api_key:
            providers.append(("openai", openai_model))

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
    auth_raw = f"{settings.langfuse_public_key}:{settings.langfuse_secret_key}".encode()
    auth_hdr = "Basic " + base64.b64encode(auth_raw).decode("ascii")
    now_iso = datetime.now(UTC).isoformat()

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
            "startTime": span.get("start_time") or now_iso,
            "endTime": span.get("end_time") or now_iso,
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
            "startTime": generation.get("start_time") or now_iso,
            "endTime": generation.get("end_time") or now_iso,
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
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=6) as resp:  # noqa: S310
            return 200 <= resp.status < 300
    except (OSError, urllib.error.HTTPError) as exc:
        logger.warning("langfuse_emit_skipped error=%s", type(exc).__name__)
        return False
