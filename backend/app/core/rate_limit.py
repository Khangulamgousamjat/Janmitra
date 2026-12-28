"""Thread-safe sliding-window per-IP / per-route Rate Limiter (protects Web AND Mobile).

Uses in-memory buckets on single-instance deployments (e.g. Render Free) with stale-key pruning.
Swap to a shared Redis backend when running multiple horizontal API replicas.
"""

import logging
import math
import threading
import time
from collections import deque
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.config import Settings, get_settings
from app.core.envelope import make_error_response
from app.core.errors import ErrorCode

logger = logging.getLogger("janmitra.ratelimit")

_WINDOW_SECONDS = 60.0
_AUTH_STRICT_PATHS = frozenset(
    {
        "/api/v1/auth/login",
        "/api/v1/auth/register",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/api/v1/auth/verify-otp",
        "/api/v1/auth/resend-otp",
    }
)
_SUBMIT_PATHS = frozenset(
    {
        "/api/v1/grievances",
        "/api/v1/grievances/drafts",
        "/api/v1/intake/transcribe",
    }
)


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._buckets: dict[tuple[str, str], deque[float]] = {}
        self._last_prune = time.monotonic()

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()
            self._last_prune = time.monotonic()

    def check(
        self,
        *,
        bucket: str,
        client_ip: str,
        limit: int,
        window_seconds: float = _WINDOW_SECONDS,
    ) -> tuple[bool, int, int]:
        """Returns (allowed, remaining, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - window_seconds
        key = (bucket, client_ip)

        with self._lock:
            if now - self._last_prune > window_seconds:
                self._prune_locked(cutoff)
                self._last_prune = now

            q = self._buckets.get(key)
            if q is None:
                q = deque()
                self._buckets[key] = q

            while q and q[0] <= cutoff:
                q.popleft()

            if len(q) >= limit:
                oldest = q[0]
                retry_after = max(1, math.ceil((oldest + window_seconds) - now))
                return False, 0, retry_after

            q.append(now)
            remaining = max(0, limit - len(q))
            return True, remaining, 0

    def _prune_locked(self, cutoff: float) -> None:
        stale_keys = []
        for k, q in self._buckets.items():
            while q and q[0] <= cutoff:
                q.popleft()
            if not q:
                stale_keys.append(k)
        for k in stale_keys:
            del self._buckets[k]


_LIMITER = SlidingWindowRateLimiter()


def reset_rate_limit_buckets() -> None:
    """Clears in-memory limiter buckets (used by hermetic test suite)."""
    _LIMITER.reset()


def extract_client_ip(request: Request, trusted_proxy_hops: int = 1) -> str:
    """Extracts client IP safely honoring Cloudflare CF-Connecting-IP and trusted proxy hops."""
    cf_ip = request.headers.get("cf-connecting-ip", "").strip()
    if cf_ip:
        return cf_ip[:64]
    xff = request.headers.get("x-forwarded-for", "").strip()
    if xff and trusted_proxy_hops > 0:
        parts = [p.strip() for p in xff.split(",") if p.strip()]
        if parts:
            idx = max(0, len(parts) - trusted_proxy_hops)
            return parts[idx][:64]
    return (request.client.host if request.client else "unknown")[:64]


def resolve_rate_limit_bucket(method: str, path: str, settings: Settings) -> tuple[str, int] | None:
    """Returns (bucket_name, per_minute_limit) or None to exempt health/preflight."""
    if method == "OPTIONS" or not path.startswith("/api/v1"):
        return None
    if path == "/api/v1/health":
        return None
    if method == "POST" and path in _AUTH_STRICT_PATHS:
        return ("auth_strict", settings.rate_limit_auth_per_minute)
    if method == "POST" and path in _SUBMIT_PATHS:
        return ("submit", settings.rate_limit_submit_per_minute)
    if method == "POST" and path.endswith("/uploads"):
        return ("uploads", settings.rate_limit_uploads_per_minute)
    if method == "GET" and path.endswith("/public-status"):
        return ("tracker", settings.rate_limit_tracker_per_minute)
    if method == "POST" and path == "/api/v1/public/translate":
        return ("translate", 120)
    return ("global", settings.rate_limit_global_per_minute)


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Applies per-IP / per-route sliding-window throttling with standard 429 + Retry-After."""

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        settings = get_settings()
        if not settings.rate_limit_enabled:
            return await call_next(request)

        resolved = resolve_rate_limit_bucket(request.method, request.url.path, settings)
        if resolved is None:
            return await call_next(request)

        bucket, limit = resolved
        client_ip = extract_client_ip(request, settings.trusted_proxy_hops)
        allowed, remaining, retry_after = _LIMITER.check(
            bucket=bucket,
            client_ip=client_ip,
            limit=limit,
        )
        if not allowed:
            cid = getattr(request.state, "correlation_id", "unknown")
            logger.warning(
                "rate_limit_exceeded",
                extra={
                    "correlation_id": cid,
                    "extra_data": {
                        "bucket": bucket,
                        "method": request.method,
                        "path": request.url.path,
                        "retry_after": retry_after,
                    },
                },
            )
            resp = JSONResponse(
                status_code=429,
                content=make_error_response(
                    message=f"Too many requests. Please wait {retry_after} seconds and try again.",
                    error_code=ErrorCode.RATE_LIMIT,
                    correlation_id=cid,
                    schema_version=settings.schema_version,
                    data={"retry_after_seconds": retry_after, "bucket": bucket},
                ),
            )
            resp.headers["Retry-After"] = str(retry_after)
            resp.headers["X-RateLimit-Limit"] = str(limit)
            resp.headers["X-RateLimit-Remaining"] = "0"
            return resp

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(limit)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        return response
