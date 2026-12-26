"""Cloudflare Turnstile CAPTCHA verification service (fail-closed when enabled).

Zero fake tokens or silent bypasses:
- When CAPTCHA_ENABLED=false (default in local dev before keys are configured), check is a no-op.
- When CAPTCHA_ENABLED=true:
  - Missing TURNSTILE_SECRET_KEY -> 503 UNAVAILABLE_DEPENDENCY (fail closed).
  - Missing/blank X-Captcha-Token -> 403 FORBIDDEN.
  - Invalid token or Turnstile HTTPS failure -> 403 / 503 (fail closed).
"""

import logging
from typing import Any

import httpx
from fastapi import Request

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.core.rate_limit import extract_client_ip

logger = logging.getLogger("janmitra.captcha")


def get_public_security_config() -> dict[str, Any]:
    """Public non-secret security flags for Web & Mobile auto-sync (ZERO secret keys!)."""
    settings = get_settings()
    enabled = bool(settings.captcha_enabled and settings.turnstile_site_key)
    return {
        "waf_enabled": settings.waf_enabled,
        "rate_limit_enabled": settings.rate_limit_enabled,
        "captcha_enabled": enabled,
        "captcha_provider": settings.captcha_provider if enabled else None,
        "turnstile_site_key": settings.turnstile_site_key if enabled else "",
    }


def verify_turnstile_token_sync(
    *,
    token: str,
    remote_ip: str | None = None,
    action: str | None = None,
) -> bool:
    """Calls Cloudflare Turnstile siteverify over HTTPS (synchronous for FastAPI def routes)."""
    settings = get_settings()
    if not settings.turnstile_secret_key:
        raise AppError(
            message="Security verification is temporarily unavailable. Please try again later.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    payload: dict[str, str] = {
        "secret": settings.turnstile_secret_key,
        "response": token,
    }
    if remote_ip and remote_ip != "unknown":
        payload["remoteip"] = remote_ip

    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.post(settings.turnstile_verify_url, data=payload)
            resp.raise_for_status()
            body = resp.json()
    except Exception as exc:
        logger.warning(
            "turnstile_verify_unreachable",
            extra={"extra_data": {"action": action, "error": type(exc).__name__}},
        )
        raise AppError(
            message="Security verification service is temporarily unavailable. Please retry.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc

    if not isinstance(body, dict) or body.get("success") is not True:
        error_codes = body.get("error-codes", []) if isinstance(body, dict) else []
        logger.info(
            "turnstile_verify_rejected",
            extra={"extra_data": {"action": action, "codes": error_codes}},
        )
        return False

    return True


def verify_captcha_if_enabled(request: Request, *, action: str) -> None:
    """Enforces X-Captcha-Token whenever CAPTCHA_ENABLED=true."""
    settings = get_settings()
    if not settings.captcha_enabled:
        return

    token = request.headers.get("x-captcha-token", "").strip()
    if not token or len(token) > 4096:
        raise AppError(
            message="Please complete the CAPTCHA security check and try again.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
            details={"captcha_required": True, "action": action},
        )

    client_ip = extract_client_ip(request, settings.trusted_proxy_hops)
    ok = verify_turnstile_token_sync(token=token, remote_ip=client_ip, action=action)
    if not ok:
        raise AppError(
            message="CAPTCHA verification failed or expired. Please try again.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
            details={"captcha_required": True, "action": action},
        )
