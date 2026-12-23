import logging
import time
import uuid
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

CORRELATION_HEADER = "X-Correlation-ID"
_SAFE_CORRELATION_MAX_LEN = 128

logger = logging.getLogger("janmitra.http")


def _resolve_correlation_id(header_value: str | None) -> str:
    if header_value:
        cleaned = header_value.strip()
        if cleaned and len(cleaned) <= _SAFE_CORRELATION_MAX_LEN and cleaned.isascii():
            return cleaned
    return str(uuid.uuid4())


class CorrelationAndSecurityMiddleware(BaseHTTPMiddleware):
    """Attaches X-Correlation-ID, logs request timing safely, and applies baseline headers."""

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        correlation_id = _resolve_correlation_id(request.headers.get(CORRELATION_HEADER))
        request.state.correlation_id = correlation_id

        start = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)

        response.headers[CORRELATION_HEADER] = correlation_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = (
            "geolocation=(self), microphone=(self), camera=(self)"
        )
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

        no_store_prefixes = (
            "/api/v1/auth",
            "/api/v1/admin",
            "/api/v1/me",
            "/api/v1/grievances",
            "/api/v1/officer",
            "/api/v1/agents",
            "/api/v1/clarifications",
        )
        if request.url.path.startswith(no_store_prefixes):
            response.headers.setdefault("Cache-Control", "no-store")

        logger.info(
            "request_completed",
            extra={
                "correlation_id": correlation_id,
                "extra_data": {
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": response.status_code,
                    "duration_ms": elapsed_ms,
                },
            },
        )
        return response
