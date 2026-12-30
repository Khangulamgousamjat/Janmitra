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
_FAST_GROQ_MODELS: tuple[str, ...] = (
    "llama-3.1-8b-instant",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
)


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

    def _add_groq(dest: list[tuple[str, str]], *, fast: bool = False) -> None:
        if settings.groq_api_key:
            for gm in (_FAST_GROQ_MODELS if fast else _DEFAULT_GROQ_MODELS):
                dest.append(("groq", gm))

    def _add_openai(dest: list[tuple[str, str]]) -> None:
        if settings.openai_api_key:
            dest.append(("openai", openai_model))

    providers: list[tuple[str, str]] = []
    if prefer_fast and settings.groq_api_key:
        # Interactive chat & Live Voice Call prefer sub-300ms llama-3.1-8b-instant on Groq LPU,
        # falling back cleanly to Gemini / OpenAI if unavailable.
        _add_groq(providers, fast=True)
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


def _to_otel_hex(raw: str, length: int) -> str:
    """Deterministically derive a valid lowercase hex OTel trace/span ID."""
    import hashlib

    clean = (raw or "").strip().lower()
    if len(clean) == length and all(c in "0123456789abcdef" for c in clean):
        return clean
    return hashlib.sha256(clean.encode("utf-8")).hexdigest()[:length]


def _iso_to_unix_ns(val: Any, fallback_ns: int) -> str:
    if not val:
        return str(fallback_ns)
    s = str(val).strip()
    if not s:
        return str(fallback_ns)
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
        return str(int(dt.timestamp() * 1_000_000_000))
    except ValueError:
        return str(fallback_ns)


def _otel_attr(key: str, value: Any) -> dict[str, Any]:
    if isinstance(value, bool):
        return {"key": key, "value": {"boolValue": value}}
    if isinstance(value, int):
        return {"key": key, "value": {"intValue": str(value)}}
    if isinstance(value, float):
        return {"key": key, "value": {"doubleValue": value}}
    if isinstance(value, list) and all(isinstance(x, str) for x in value):
        return {
            "key": key,
            "value": {"arrayValue": {"values": [{"stringValue": x} for x in value]}},
        }
    if isinstance(value, (dict, list)):
        return {"key": key, "value": {"stringValue": json.dumps(value, ensure_ascii=False)}}
    return {"key": key, "value": {"stringValue": str(value)}}


def langfuse_trace_url(host: str, trace_id: str) -> str:
    """Build direct Langfuse v4 trace URL using the deterministic 32-hex OTel trace ID."""
    base = host.rstrip("/")
    if "/project/" in base:
        base = base.split("/project/", 1)[0].rstrip("/")
    return f"{base}/trace/{_to_otel_hex(trace_id, 32)}"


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
    """Best-effort OpenTelemetry OTLP/HTTP JSON trace push to Langfuse v4 (zero PII; never fails pipeline)."""
    settings = get_settings()
    if not settings.observability_configured:
        return False

    base = settings.langfuse_host.rstrip("/")
    # Guard against accidental /project/... suffix in LANGFUSE_HOST env var.
    if "/project/" in base:
        base = base.split("/project/", 1)[0].rstrip("/")
    auth_raw = f"{settings.langfuse_public_key}:{settings.langfuse_secret_key}".encode()
    auth_hdr = "Basic " + base64.b64encode(auth_raw).decode("ascii")

    now_ns = int(datetime.now(UTC).timestamp() * 1_000_000_000)
    otel_trace_id = _to_otel_hex(trace_id, 32)
    trace_tags = tags or ["janmitra", "agentic-redressal", "ai-system"]

    # Determine root span window from child spans (or fall back to now)
    start_candidates: list[int] = []
    end_candidates: list[int] = []
    for sp in spans or []:
        st_ns = int(_iso_to_unix_ns(sp.get("start_time"), now_ns))
        et_ns = int(_iso_to_unix_ns(sp.get("end_time"), st_ns + 50_000_000))
        start_candidates.append(st_ns)
        end_candidates.append(max(et_ns, st_ns + 1_000_000))
    root_start_ns = min(start_candidates) if start_candidates else now_ns
    root_end_ns = max(end_candidates) if end_candidates else (now_ns + 100_000_000)
    root_span_id = _to_otel_hex(f"root:{trace_id}", 16)

    root_attrs: list[dict[str, Any]] = [
        _otel_attr("langfuse.trace.name", name),
        _otel_attr("langfuse.trace.tags", trace_tags),
        _otel_attr("langfuse.trace.input", input_summary or {}),
        _otel_attr("langfuse.trace.output", output_summary),
        _otel_attr("langfuse.observation.type", "span"),
        _otel_attr("langfuse.observation.input", input_summary or {}),
        _otel_attr("langfuse.observation.output", output_summary),
        _otel_attr("janmitra.external_trace_id", trace_id),
    ]
    for mk, mv in (metadata or {}).items():
        if mv is not None:
            root_attrs.append(_otel_attr(f"langfuse.trace.metadata.{mk}", mv))

    otel_spans: list[dict[str, Any]] = [
        {
            "traceId": otel_trace_id,
            "spanId": root_span_id,
            "name": name,
            "kind": 1,
            "startTimeUnixNano": str(root_start_ns),
            "endTimeUnixNano": str(root_end_ns),
            "attributes": root_attrs,
            "status": {"code": 1},
        }
    ]

    span_id_map: dict[str, str] = {}
    for sp in spans or []:
        raw_sid = str(sp.get("id") or uuid.uuid4())
        sid = _to_otel_hex(raw_sid, 16)
        span_id_map[raw_sid] = sid
        st_ns = int(_iso_to_unix_ns(sp.get("start_time"), root_start_ns))
        et_ns = max(int(_iso_to_unix_ns(sp.get("end_time"), st_ns + 50_000_000)), st_ns + 1_000_000)
        level = str(sp.get("level") or "DEFAULT").upper()
        sp_attrs: list[dict[str, Any]] = [
            _otel_attr("langfuse.observation.type", "span"),
            _otel_attr("langfuse.observation.level", level),
            _otel_attr("langfuse.observation.input", sp.get("input") or {}),
            _otel_attr("langfuse.observation.output", sp.get("output") or {}),
        ]
        for mk, mv in (sp.get("metadata") or {}).items():
            if mv is not None:
                sp_attrs.append(_otel_attr(f"langfuse.observation.metadata.{mk}", mv))
        otel_spans.append(
            {
                "traceId": otel_trace_id,
                "spanId": sid,
                "parentSpanId": root_span_id,
                "name": str(sp.get("name") or "agent_step"),
                "kind": 1,
                "startTimeUnixNano": str(st_ns),
                "endTimeUnixNano": str(et_ns),
                "attributes": sp_attrs,
                "status": {"code": 2 if level == "ERROR" else 1},
            }
        )

    if generation:
        gen_sid = _to_otel_hex(str(generation.get("id") or f"gen:{trace_id}"), 16)
        raw_parent = str(generation.get("parent_id") or "")
        parent_sid = span_id_map.get(raw_parent) or (
            _to_otel_hex(raw_parent, 16) if raw_parent else root_span_id
        )
        g_st = int(_iso_to_unix_ns(generation.get("start_time"), root_start_ns))
        g_et = max(int(_iso_to_unix_ns(generation.get("end_time"), g_st + 250_000_000)), g_st + 1_000_000)
        gen_attrs: list[dict[str, Any]] = [
            _otel_attr("langfuse.observation.type", "generation"),
            _otel_attr("langfuse.observation.model.name", str(generation.get("model") or "rule-engine-v1")),
            _otel_attr("langfuse.observation.input", generation.get("input") or {}),
            _otel_attr("langfuse.observation.output", generation.get("output") or {}),
        ]
        for mk, mv in (generation.get("metadata") or {}).items():
            if mv is not None:
                gen_attrs.append(_otel_attr(f"langfuse.observation.metadata.{mk}", mv))
        otel_spans.append(
            {
                "traceId": otel_trace_id,
                "spanId": gen_sid,
                "parentSpanId": parent_sid,
                "name": str(generation.get("name") or "llm_structured_classification"),
                "kind": 1,
                "startTimeUnixNano": str(g_st),
                "endTimeUnixNano": str(g_et),
                "attributes": gen_attrs,
                "status": {"code": 1},
            }
        )

    otlp_payload = {
        "resourceSpans": [
            {
                "resource": {
                    "attributes": [
                        _otel_attr("service.name", "janmitra-backend"),
                        _otel_attr("deployment.environment", settings.app_env),
                    ]
                },
                "scopeSpans": [
                    {
                        "scope": {"name": "janmitra.agentic_pipeline", "version": "2.0.0"},
                        "spans": otel_spans,
                    }
                ],
            }
        ]
    }

    req = urllib.request.Request(
        f"{base}/api/public/otel/v1/traces",
        data=json.dumps(otlp_payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": auth_hdr,
            "User-Agent": "JanMitra-API/1.0",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:  # noqa: S310
            if 200 <= resp.status < 300:
                return True
            raw_body = resp.read().decode("utf-8", errors="ignore")[:300]
            logger.warning("langfuse_otel_rejected status=%s body=%s", resp.status, raw_body)
            return False
    except urllib.error.HTTPError as exc:
        err_body = ""
        try:
            err_body = exc.read().decode("utf-8", errors="ignore")[:300]
        except OSError:
            pass
        logger.warning(
            "langfuse_otel_http_error status=%s host=%s body=%s",
            exc.code,
            base,
            err_body,
        )
        return False
    except OSError as exc:
        logger.warning("langfuse_otel_skipped host=%s error=%s", base, type(exc).__name__)
        return False
