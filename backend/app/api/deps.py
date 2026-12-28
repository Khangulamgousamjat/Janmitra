"""Server-side authentication, CSRF, role & permission dependencies."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.core.security import (
    CSRF_HEADER_NAME,
    SESSION_COOKIE_NAME,
    constant_time_equals,
    derive_csrf_token,
    ensure_utc,
    hmac_sha256_hex,
)
from app.db.enums import AccountStatus, RoleCode
from app.db.session import get_db
from app.models.identity import Session as DbSession
from app.models.identity import User
from app.services.auth_service import resolve_primary_role, resolve_user_permissions

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})


@dataclass
class AuthContext:
    user: User
    session: DbSession
    role: RoleCode
    permissions: list[str]
    csrf_token: str


def _extract_session_token(request: Request) -> tuple[str | None, bool]:
    """Return (raw_token, is_bearer). Prefers explicit Authorization: Bearer for native mobile."""
    auth_header = request.headers.get("authorization", "").strip()
    if auth_header.lower().startswith("bearer "):
        token = auth_header[7:].strip()
        if token:
            return token, True
    return request.cookies.get(SESSION_COOKIE_NAME), False


def get_optional_auth(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> AuthContext | None:
    """Resolve active session via Bearer token (mobile) or HttpOnly cookie (web)."""
    settings = get_settings()
    raw_token, is_bearer = _extract_session_token(request)
    if not raw_token:
        return None

    token_hash = hmac_sha256_hex(settings.app_secret_key, f"sess:{raw_token}")
    sess = db.scalar(select(DbSession).where(DbSession.refresh_token_hash == token_hash))
    now = datetime.now(UTC)
    if (
        sess is None or sess.revoked_at is not None or ensure_utc(sess.expires_at) <= now  # type: ignore[operator]
    ):
        return None

    user = db.get(User, sess.user_id)
    if user is None or user.account_status in {AccountStatus.BLOCKED, AccountStatus.DEACTIVATED}:
        return None

    role_code = resolve_primary_role(db, user.id)
    # Staff/Admin sessions enforce strict server-authoritative idle timeout;
    # citizens remain signed in persistently.
    if role_code != RoleCode.CITIZEN:
        idle_limit_seconds = max(1, settings.staff_idle_timeout_minutes) * 60
        last_active = ensure_utc(sess.last_active_at)
        if last_active is not None and (now - last_active).total_seconds() >= idle_limit_seconds:
            sess.revoked_at = now
            sess.revoked_reason = "IDLE_TIMEOUT_30M"
            db.commit()
            return None

    expected_csrf = derive_csrf_token(settings.app_secret_key, raw_token)
    # CSRF double-submit is required for cookie auth; native Bearer headers cannot be CSRF-forged.
    if not is_bearer and request.method.upper() not in SAFE_METHODS:
        supplied_csrf = request.headers.get(CSRF_HEADER_NAME, "")
        if not supplied_csrf or not constant_time_equals(supplied_csrf, expected_csrf):
            raise AppError(
                message="Invalid or missing security token. Please refresh and retry.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )

    if request.headers.get("x-skip-idle-refresh", "").strip() != "1":
        prev_active = ensure_utc(sess.last_active_at)
        if prev_active is None or (now - prev_active).total_seconds() >= 60:
            sess.last_active_at = now
            db.commit()

    perms = resolve_user_permissions(db, user.id, role_code)
    return AuthContext(
        user=user,
        session=sess,
        role=role_code,
        permissions=perms,
        csrf_token=expected_csrf,
    )


def require_auth(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> AuthContext:
    ctx = get_optional_auth(request, db)
    if ctx is None:
        raise AppError(
            message="Authentication required. Please sign in.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )
    return ctx


def require_roles(*allowed: RoleCode):
    allowed_set = frozenset(allowed)

    def _checker(ctx: Annotated[AuthContext, Depends(require_auth)]) -> AuthContext:
        if ctx.role not in allowed_set:
            raise AppError(
                message="You do not have permission to perform this action.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )
        return ctx

    return _checker


def require_permissions(*required: str):
    required_set = frozenset(required)

    def _checker(ctx: Annotated[AuthContext, Depends(require_auth)]) -> AuthContext:
        if not required_set.issubset(set(ctx.permissions)):
            raise AppError(
                message="You do not have permission to perform this action.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )
        return ctx

    return _checker
