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


def require_auth(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> AuthContext:
    settings = get_settings()
    raw_token = request.cookies.get(SESSION_COOKIE_NAME)
    if not raw_token:
        raise AppError(
            message="Authentication required. Please sign in.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    token_hash = hmac_sha256_hex(settings.app_secret_key, f"sess:{raw_token}")
    sess = db.scalar(select(DbSession).where(DbSession.refresh_token_hash == token_hash))
    now = datetime.now(UTC)
    if (
        sess is None or sess.revoked_at is not None or ensure_utc(sess.expires_at) <= now  # type: ignore[operator]
    ):
        raise AppError(
            message="Your session has expired. Please sign in again.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    expected_csrf = derive_csrf_token(settings.app_secret_key, raw_token)
    if request.method.upper() not in SAFE_METHODS:
        supplied_csrf = request.headers.get(CSRF_HEADER_NAME, "")
        if not supplied_csrf or not constant_time_equals(supplied_csrf, expected_csrf):
            raise AppError(
                message="Invalid or missing security token. Please refresh and retry.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )

    user = db.get(User, sess.user_id)
    if user is None or user.account_status in {AccountStatus.BLOCKED, AccountStatus.DEACTIVATED}:
        raise AppError(
            message="Account is unavailable. Please contact administration.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    sess.last_active_at = now
    db.flush()

    role_code = resolve_primary_role(db, user.id)
    perms = resolve_user_permissions(db, user.id, role_code)
    return AuthContext(
        user=user,
        session=sess,
        role=role_code,
        permissions=perms,
        csrf_token=expected_csrf,
    )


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
