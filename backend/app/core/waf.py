"""In-App FastAPI WAF Middleware (defense-in-depth alongside Edge WAF like Cloudflare).

Inspects URL paths, decoded query strings, User-Agent, and Content-Length without blindly
corrupting legitimate multilingual (English/Hindi/Marathi) civic grievance JSON bodies.
"""

import logging
import re
from collections.abc import Awaitable, Callable
from urllib.parse import unquote

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import get_settings
from app.core.envelope import make_error_response
from app.core.errors import ErrorCode

logger = logging.getLogger("janmitra.waf")

_BLOCKED_PATH_PREFIXES = (
    "/.env",
    "/.git",
    "/.svn",
    "/.htaccess",
    "/wp-admin",
    "/wp-login",
    "/wp-content",
    "/phpmyadmin",
    "/pma",
    "/xmlrpc.php",
    "/actuator",
    "/server-status",
    "/cgi-bin",
    "/etc/passwd",
    "/proc/self",
)

_BLOCKED_USER_AGENTS = (
    "sqlmap",
    "nikto",
    "acunetix",
    "masscan",
    "dirbuster",
    "gobuster",
    "wfuzz",
    "havij",
    "nessus",
)

_PATH_TRAVERSAL_RE = re.compile(r"(\.\./|\.\.\\|%2e%2e|%252e)", re.IGNORECASE)
_QUERY_ATTACK_RE = re.compile(
    r"("
    r"<\s*script\b|"
    r"javascript\s*:|"
    r"onerror\s*=|"
    r"onload\s*=|"
    r"\bunion\s+(all\s+)?select\b|"
    r"\bdrop\s+table\b|"
    r";\s*shutdown\b|"
    r"\bsleep\s*\(\s*\d+\s*\)|"
    r"\bbenchmark\s*\(\s*\d+|"
    r"\bwaitfor\s+delay\b|"
    r"'\s*or\s*'?\d+'\s*=\s*'?\d+"
    r")",
    re.IGNORECASE,
)


def _is_large_media_route(path: str) -> bool:
    return path.endswith("/uploads") or path == "/api/v1/intake/transcribe"


def _blocked_response(
    request: Request,
    *,
    status_code: int,
    error_code: str,
    message: str,
    reason: str,
) -> JSONResponse:
    settings = get_settings()
    cid = getattr(request.state, "correlation_id", "unknown")
    logger.warning(
        "waf_request_blocked",
        extra={
            "correlation_id": cid,
            "extra_data": {
                "reason": reason,
                "method": request.method,
                "path": request.url.path,
            },
        },
    )
    resp = JSONResponse(
        status_code=status_code,
        content=make_error_response(
            message=message,
            error_code=error_code,
            correlation_id=cid,
            schema_version=settings.schema_version,
        ),
    )
    resp.headers["X-WAF-Action"] = "BLOCKED"
    return resp


def inspect_request_for_waf(
    *,
    path: str,
    raw_query: str,
    user_agent: str,
    content_length_raw: str | None,
    max_body_bytes: int,
    max_upload_body_bytes: int,
) -> tuple[int, str, str, str] | None:
    """Pure WAF inspection helper — returns (status, error_code, message, reason) or None."""
    decoded_path = unquote(path or "")
    decoded_query = unquote(raw_query or "")

    # 1. Null-byte injection
    if "\x00" in decoded_path or "\x00" in decoded_query or "%00" in (path + raw_query).lower():
        return (403, ErrorCode.FORBIDDEN, "Request blocked by security policy.", "null_byte")

    # 2. Path traversal
    if _PATH_TRAVERSAL_RE.search(path) or _PATH_TRAVERSAL_RE.search(decoded_path):
        return (403, ErrorCode.FORBIDDEN, "Request blocked by security policy.", "path_traversal")

    # 3. Known exploit/scanner probe paths
    lower_path = decoded_path.lower()
    if any(
        lower_path.startswith(prefix) or f"/{prefix.lstrip('/')}" in lower_path
        for prefix in _BLOCKED_PATH_PREFIXES
    ):
        return (403, ErrorCode.FORBIDDEN, "Request blocked by security policy.", "probe_path")

    # 4. Known malicious scanner User-Agents
    lower_ua = (user_agent or "").lower()
    if any(sig in lower_ua for sig in _BLOCKED_USER_AGENTS):
        return (403, ErrorCode.FORBIDDEN, "Request blocked by security policy.", "scanner_ua")

    # 5. High-signal SQLi / XSS signatures in query string or URL path
    if _QUERY_ATTACK_RE.search(decoded_query) or _QUERY_ATTACK_RE.search(decoded_path):
        return (403, ErrorCode.FORBIDDEN, "Request blocked by security policy.", "attack_signature")

    # 6. Oversized payload Content-Length guard
    if content_length_raw:
        try:
            content_length = int(content_length_raw)
        except ValueError:
            return (400, ErrorCode.VALIDATION_ERROR, "Invalid Content-Length header.", "bad_length")
        cap = max_upload_body_bytes if _is_large_media_route(path) else max_body_bytes
        if content_length > cap:
            return (
                413,
                ErrorCode.FILE_TOO_LARGE,
                "Request payload exceeds the maximum allowed size.",
                "oversized_body",
            )

    return None


class WafMiddleware(BaseHTTPMiddleware):
    """Applies low-false-positive in-app WAF rules to every incoming request."""

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        settings = get_settings()
        if not settings.waf_enabled or request.method == "OPTIONS":
            return await call_next(request)

        violation = inspect_request_for_waf(
            path=request.url.path,
            raw_query=request.url.query,
            user_agent=request.headers.get("user-agent", ""),
            content_length_raw=request.headers.get("content-length"),
            max_body_bytes=settings.waf_max_body_bytes,
            max_upload_body_bytes=settings.waf_max_upload_body_bytes,
        )
        if violation is not None:
            status_code, error_code, message, reason = violation
            return _blocked_response(
                request,
                status_code=status_code,
                error_code=error_code,
                message=message,
                reason=reason,
            )

        return await call_next(request)
