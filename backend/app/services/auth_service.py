"""Domain logic for Phase 5 auth (4-Login Model, Email OTP MFA, Lockout, Sessions)."""

import json
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode
from app.core.security import (
    constant_time_equals,
    derive_csrf_token,
    ensure_utc,
    generate_numeric_otp,
    generate_opaque_token,
    hash_password,
    hmac_sha256_hex,
    is_valid_email,
    mask_email,
    normalize_email,
    normalize_indian_mobile,
    remaining_seconds,
    validate_password_policy,
    verify_password,
)
from app.db.enums import (
    AccountStatus,
    ActorType,
    AuthProvider,
    ClientType,
    OtpPurpose,
    RoleCode,
)
from app.models.governance import AuditEvent, SecurityEvent
from app.models.identity import (
    AuthIdentity,
    EmailOtpChallenge,
    LoginLockout,
    Permission,
    Role,
    RolePermission,
    User,
    UserPermissionOverride,
    UserRoleAssignment,
)
from app.models.identity import Session as DbSession
from app.services.email_service import send_email

ADMIN_ROLES: frozenset[RoleCode] = frozenset(
    {
        RoleCode.DISTRICT_MUNICIPAL_ADMIN,
        RoleCode.STATE_ADMIN,
        RoleCode.DEVELOPER_MAIN_ADMIN,
    }
)

WORKSPACE_BY_ROLE: dict[RoleCode, str] = {
    RoleCode.CITIZEN: "/citizen",
    RoleCode.DISTRICT_MUNICIPAL_ADMIN: "/admin/local",
    RoleCode.STATE_ADMIN: "/admin/state",
    RoleCode.DEVELOPER_MAIN_ADMIN: "/admin/main",
}

STAFF_SESSION_TTL_DAYS = 7
CITIZEN_SESSION_TTL_DAYS = 365
SESSION_TTL_DAYS = STAFF_SESSION_TTL_DAYS
MAX_OTP_ATTEMPTS = 5

GoogleTokenVerifier = Callable[[str], dict[str, Any]]
_google_verifier: GoogleTokenVerifier | None = None


def set_google_token_verifier(verifier: GoogleTokenVerifier | None) -> None:
    """Allow dependency injection of verified Google ID token validation (e.g. OAuth adapter)."""
    global _google_verifier
    _google_verifier = verifier


@dataclass
class IssuedSession:
    session: DbSession
    raw_token: str
    csrf_token: str


def _actor_for_role(role: RoleCode) -> ActorType:
    if role == RoleCode.DISTRICT_MUNICIPAL_ADMIN:
        return ActorType.DISTRICT_MUNICIPAL_ADMIN
    if role == RoleCode.STATE_ADMIN:
        return ActorType.STATE_ADMIN
    if role == RoleCode.DEVELOPER_MAIN_ADMIN:
        return ActorType.DEVELOPER_MAIN_ADMIN
    return ActorType.CITIZEN


def _write_audit(
    db: Session,
    *,
    actor_type: ActorType,
    actor_id: uuid.UUID | None,
    action: str,
    entity_type: str,
    entity_id: str,
    correlation_id: str,
    reason: str | None = None,
    outcome: str = "SUCCESS",
) -> None:
    db.add(
        AuditEvent(
            actor_type=actor_type,
            actor_id=actor_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            reason=reason,
            correlation_id=correlation_id,
            outcome=outcome,
        )
    )


def _write_security_event(
    db: Session,
    *,
    user_id: uuid.UUID | None,
    event_type: str,
    severity: str,
    metadata_safe: dict[str, Any],
    correlation_id: str,
) -> None:
    db.add(
        SecurityEvent(
            user_id=user_id,
            event_type=event_type,
            severity=severity,
            metadata_safe_json=metadata_safe,
            correlation_id=correlation_id,
        )
    )


def resolve_primary_role(db: Session, user_id: uuid.UUID) -> RoleCode:
    now = datetime.now(UTC)
    rows = db.execute(
        select(Role.code, UserRoleAssignment.valid_until)
        .join(UserRoleAssignment, UserRoleAssignment.role_id == Role.id)
        .where(
            UserRoleAssignment.user_id == user_id,
            UserRoleAssignment.status == "ACTIVE",
        )
    ).all()
    active_roles = [
        code for code, valid_until in rows if valid_until is None or ensure_utc(valid_until) > now
    ]
    for candidate in (
        RoleCode.DEVELOPER_MAIN_ADMIN,
        RoleCode.STATE_ADMIN,
        RoleCode.DISTRICT_MUNICIPAL_ADMIN,
        RoleCode.CITIZEN,
    ):
        if candidate in active_roles:
            return candidate
    return RoleCode.CITIZEN


_ROLE_BASE_PERMS_TTL_SECONDS = 30.0
_ROLE_BASE_PERMS_CACHE: dict[RoleCode, tuple[float, frozenset[str]]] = {}


def invalidate_role_perm_cache() -> None:
    """Clear short-lived static role->permissions cache if role definitions change."""
    _ROLE_BASE_PERMS_CACHE.clear()


def _get_role_base_permissions(db: Session, role_code: RoleCode) -> frozenset[str]:
    now_mono = time.monotonic()
    cached = _ROLE_BASE_PERMS_CACHE.get(role_code)
    if cached is not None and cached[0] > now_mono:
        return cached[1]
    base_codes = frozenset(
        db.scalars(
            select(Permission.code)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .join(Role, Role.id == RolePermission.role_id)
            .where(Role.code == role_code)
        ).all()
    )
    _ROLE_BASE_PERMS_CACHE[role_code] = (now_mono + _ROLE_BASE_PERMS_TTL_SECONDS, base_codes)
    return base_codes


def resolve_user_permissions(db: Session, user_id: uuid.UUID, role_code: RoleCode) -> list[str]:
    perms: set[str] = set(_get_role_base_permissions(db, role_code))

    # User-specific overrides are ALWAYS fetched live so grants/revokes take effect immediately.
    overrides = db.execute(
        select(Permission.code, UserPermissionOverride.granted)
        .join(UserPermissionOverride, UserPermissionOverride.permission_id == Permission.id)
        .where(UserPermissionOverride.user_id == user_id)
    ).all()
    for code, granted in overrides:
        if granted:
            perms.add(code)
        else:
            perms.discard(code)
    return sorted(perms)


def build_user_profile(db: Session, user: User) -> dict[str, Any]:
    role_code = resolve_primary_role(db, user.id)
    permissions = resolve_user_permissions(db, user.id, role_code)
    must_complete = role_code == RoleCode.CITIZEN and (
        not user.mobile_e164 or len(user.display_name.strip()) < 2
    )
    return {
        "id": str(user.id),
        "display_name": user.display_name,
        "email_masked": mask_email(user.email_normalized),
        "email": user.email_normalized,
        "mobile_e164": user.mobile_e164,
        "role": role_code.value,
        "permissions": permissions,
        "workspace_path": WORKSPACE_BY_ROLE[role_code],
        "preferred_language": user.preferred_language,
        "account_status": user.account_status.value,
        "email_verified": user.email_verified_at is not None,
        "must_complete_profile": must_complete,
    }


def _issue_session(db: Session, user: User, device_label: str) -> IssuedSession:
    settings = get_settings()
    now = datetime.now(UTC)
    role_code = resolve_primary_role(db, user.id)
    ttl_days = (
        CITIZEN_SESSION_TTL_DAYS if role_code == RoleCode.CITIZEN else STAFF_SESSION_TTL_DAYS
    )
    raw_token = generate_opaque_token(32)
    token_hash = hmac_sha256_hex(settings.app_secret_key, f"sess:{raw_token}")
    csrf_token = derive_csrf_token(settings.app_secret_key, raw_token)
    sess = DbSession(
        user_id=user.id,
        device_label=device_label.strip()[:120] or "Web Browser",
        client_type=ClientType.WEB_COOKIE,
        refresh_token_hash=token_hash,
        issued_at=now,
        last_active_at=now,
        expires_at=now + timedelta(days=ttl_days),
    )
    db.add(sess)
    db.flush()
    return IssuedSession(session=sess, raw_token=raw_token, csrf_token=csrf_token)


def _create_and_send_otp(
    db: Session,
    *,
    user: User,
    purpose: OtpPurpose,
    enforce_cooldown: bool = False,
) -> int:
    settings = get_settings()
    now = datetime.now(UTC)

    latest = db.scalar(
        select(EmailOtpChallenge)
        .where(
            EmailOtpChallenge.user_id == user.id,
            EmailOtpChallenge.purpose == purpose,
        )
        .order_by(EmailOtpChallenge.created_at.desc())
        .limit(1)
    )
    if enforce_cooldown and latest is not None:
        elapsed = (now - ensure_utc(latest.created_at)).total_seconds()  # type: ignore[operator]
        if elapsed < settings.otp_resend_cooldown_seconds:
            wait = int(settings.otp_resend_cooldown_seconds - elapsed) + 1
            raise AppError(
                message=f"Please wait {wait} seconds before requesting another OTP.",
                error_code=ErrorCode.RATE_LIMIT,
                status_code=429,
                details={"retry_after_seconds": wait},
            )

    otp = generate_numeric_otp(6)
    otp_hash = hmac_sha256_hex(
        settings.app_secret_key,
        f"otp:{user.id}:{purpose.value}:{otp}",
    )
    challenge = EmailOtpChallenge(
        user_id=user.id,
        purpose=purpose,
        otp_hash=otp_hash,
        attempt_count=0,
        expires_at=now + timedelta(seconds=settings.otp_expiry_seconds),
        created_at=now,
    )
    db.add(challenge)
    db.flush()

    if user.email_normalized:
        minutes = max(1, settings.otp_expiry_seconds // 60)
        send_email(
            to_email=user.email_normalized,
            subject=f"JanMitra AI verification code ({purpose.value.replace('_', ' ').title()})",
            body_text=(
                f"Your one-time verification code is: {otp}\n\n"
                f"It expires in {minutes} minutes. Do not share this code with anyone."
            ),
            template_kind=f"otp_{purpose.value.lower()}",
        )
    return settings.otp_resend_cooldown_seconds


def _verify_and_consume_otp(
    db: Session,
    *,
    user: User,
    purpose: OtpPurpose,
    otp_code: str,
) -> EmailOtpChallenge:
    settings = get_settings()
    now = datetime.now(UTC)
    lock_key = user.email_normalized or str(user.id)

    # Always block OTP verification while the account is inside its lockout window.
    _check_lockout(db, lock_key)

    challenge = db.scalar(
        select(EmailOtpChallenge)
        .where(
            EmailOtpChallenge.user_id == user.id,
            EmailOtpChallenge.purpose == purpose,
            EmailOtpChallenge.consumed_at.is_(None),
        )
        .order_by(EmailOtpChallenge.created_at.desc())
        .limit(1)
    )
    if challenge is None:
        raise AppError(
            message="Invalid or expired verification code.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )
    if ensure_utc(challenge.expires_at) <= now:  # type: ignore[operator]
        raise AppError(
            message="This verification code has expired. Request a new code.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )
    if challenge.attempt_count >= MAX_OTP_ATTEMPTS:
        raise AppError(
            message="Too many incorrect code attempts for this code. Request a new verification code.",
            error_code=ErrorCode.RATE_LIMIT,
            status_code=429,
        )

    expected = hmac_sha256_hex(
        settings.app_secret_key,
        f"otp:{user.id}:{purpose.value}:{otp_code}",
    )
    if not constant_time_equals(challenge.otp_hash, expected):
        challenge.attempt_count += 1
        lock_secs = _record_failed_attempt(db, lock_key)
        _write_security_event(
            db,
            user_id=user.id,
            event_type="OTP_VERIFICATION_FAILED",
            severity="WARN" if lock_secs else "INFO",
            metadata_safe={
                "purpose": purpose.value,
                "attempts": challenge.attempt_count,
                "locked": bool(lock_secs),
            },
            correlation_id="otp-check",
        )
        db.commit()
        if lock_secs:
            raise AppError(
                message=f"Too many failed attempts. Account locked — try again in {lock_secs} seconds.",
                error_code=ErrorCode.RATE_LIMIT,
                status_code=423,
                details={
                    "locked_until": (now + timedelta(seconds=lock_secs)).isoformat(),
                    "retry_after_seconds": lock_secs,
                },
            )
        remaining = max(1, min(MAX_OTP_ATTEMPTS - challenge.attempt_count, settings.auth_lockout_max_attempts))
        if challenge.attempt_count >= MAX_OTP_ATTEMPTS:
            raise AppError(
                message="Too many incorrect code attempts. Request a new verification code.",
                error_code=ErrorCode.RATE_LIMIT,
                status_code=429,
            )
        raise AppError(
            message=(
                f"Invalid verification code. {remaining} attempt(s) remaining "
                f"before a {settings.auth_lockout_seconds}-second lockout."
            ),
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
            details={"attempts_remaining": remaining},
        )

    challenge.consumed_at = now
    db.flush()
    return challenge


def _lockout_hash(identifier_key: str) -> str:
    settings = get_settings()
    return hmac_sha256_hex(settings.app_secret_key, f"lock:{identifier_key}")


def _check_lockout(db: Session, identifier_key: str) -> None:
    rec = db.scalar(
        select(LoginLockout).where(LoginLockout.identifier_hash == _lockout_hash(identifier_key))
    )
    if not rec or not rec.locked_until:
        return
    wait = remaining_seconds(rec.locked_until)
    if wait > 0:
        raise AppError(
            message=f"Too many failed attempts. Try again in {wait} seconds.",
            error_code=ErrorCode.RATE_LIMIT,
            status_code=423,
            details={
                "locked_until": ensure_utc(rec.locked_until).isoformat(),  # type: ignore[union-attr]
                "retry_after_seconds": wait,
            },
        )


def _record_failed_attempt(db: Session, identifier_key: str) -> int | None:
    settings = get_settings()
    now = datetime.now(UTC)
    hashed = _lockout_hash(identifier_key)
    rec = db.scalar(select(LoginLockout).where(LoginLockout.identifier_hash == hashed))
    if not rec:
        rec = LoginLockout(identifier_hash=hashed, failed_attempts=0)
        db.add(rec)
    if rec.locked_until and remaining_seconds(rec.locked_until, now) == 0:
        rec.failed_attempts = 0
        rec.locked_until = None
    rec.failed_attempts += 1
    rec.last_failed_at = now
    if rec.failed_attempts >= settings.auth_lockout_max_attempts:
        rec.locked_until = now + timedelta(seconds=settings.auth_lockout_seconds)
        db.commit()
        return settings.auth_lockout_seconds
    db.commit()
    return None


def _clear_lockout(db: Session, identifier_key: str) -> None:
    rec = db.scalar(
        select(LoginLockout).where(LoginLockout.identifier_hash == _lockout_hash(identifier_key))
    )
    if rec:
        rec.failed_attempts = 0
        rec.locked_until = None
        db.flush()


def _find_user_by_identifier(db: Session, identifier: str) -> tuple[User | None, str]:
    raw = identifier.strip()
    if "@" in raw:
        norm = normalize_email(raw)
        return db.scalar(select(User).where(User.email_normalized == norm)), norm
    mobile = normalize_indian_mobile(raw)
    if mobile:
        return db.scalar(select(User).where(User.mobile_e164 == mobile)), mobile
    return None, raw.lower()


def register_citizen(
    db: Session,
    *,
    display_name: str,
    email: str,
    mobile: str,
    password: str,
    confirm_password: str,
    preferred_language: str,
    correlation_id: str,
) -> dict[str, Any]:
    clean_name = display_name.strip()
    clean_email = normalize_email(email)
    if len(clean_name) < 2:
        raise AppError(
            message="Please enter your full name.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if not is_valid_email(clean_email):
        raise AppError(
            message="Please enter a valid email address.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    mobile_e164 = normalize_indian_mobile(mobile)
    if not mobile_e164:
        raise AppError(
            message="Please enter a valid 10-digit Indian mobile number.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if password != confirm_password:
        raise AppError(
            message="Password and confirm password do not match.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    policy_err = validate_password_policy(password)
    if policy_err:
        raise AppError(message=policy_err, error_code=ErrorCode.VALIDATION_ERROR, status_code=422)

    if db.scalar(select(User).where(User.email_normalized == clean_email)):
        raise AppError(
            message="An account with this email already exists.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )
    if db.scalar(select(User).where(User.mobile_e164 == mobile_e164)):
        raise AppError(
            message="An account with this mobile number already exists.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )

    citizen_role = db.scalar(select(Role).where(Role.code == RoleCode.CITIZEN))
    if not citizen_role:
        raise AppError(
            message="Citizen role is not initialized. Run database seed first.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    user = User(
        display_name=clean_name,
        email_normalized=clean_email,
        mobile_e164=mobile_e164,
        password_hash=hash_password(password),
        account_status=AccountStatus.PENDING_VERIFICATION,
        preferred_language=preferred_language,
    )
    db.add(user)
    db.flush()

    db.add(
        AuthIdentity(
            user_id=user.id,
            provider=AuthProvider.EMAIL_PASSWORD,
            provider_subject=clean_email,
        )
    )
    db.add(UserRoleAssignment(user_id=user.id, role_id=citizen_role.id, status="ACTIVE"))
    cooldown = _create_and_send_otp(db, user=user, purpose=OtpPurpose.SIGNUP)
    _write_audit(
        db,
        actor_type=ActorType.CITIZEN,
        actor_id=user.id,
        action="CITIZEN_REGISTERED",
        entity_type="user",
        entity_id=str(user.id),
        correlation_id=correlation_id,
    )
    db.commit()

    return {
        "email_masked": mask_email(clean_email),
        "verification_required": True,
        "resend_cooldown_seconds": cooldown,
    }


def login_with_password(
    db: Session,
    *,
    identifier: str,
    password: str,
    door: str,
    device_label: str,
    correlation_id: str,
) -> tuple[dict[str, Any], IssuedSession | None, int]:
    # Staff accounts strictly sign in with official email only — mobile numbers on staff
    # profiles are stored solely for contact & future SMS OTP, never for login.
    if door == "staff" and "@" not in identifier.strip():
        raise AppError(
            message="Please sign in with your official email address.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    user, lock_key = _find_user_by_identifier(db, identifier)
    _check_lockout(db, lock_key)

    if not user or not verify_password(user.password_hash, password):
        lock_secs = _record_failed_attempt(db, lock_key)
        _write_security_event(
            db,
            user_id=user.id if user else None,
            event_type="LOGIN_FAILED",
            severity="WARN" if lock_secs else "INFO",
            metadata_safe={"door": door, "locked": bool(lock_secs)},
            correlation_id=correlation_id,
        )
        db.commit()
        if lock_secs:
            raise AppError(
                message=f"Too many failed attempts. Try again in {lock_secs} seconds.",
                error_code=ErrorCode.RATE_LIMIT,
                status_code=423,
                details={"retry_after_seconds": lock_secs},
            )
        raise AppError(
            message="Invalid credentials. Please check your details and try again.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    if user.account_status in {AccountStatus.BLOCKED, AccountStatus.DEACTIVATED}:
        raise AppError(
            message="Unable to sign in with this account. Contact portal administration.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )

    role_code = resolve_primary_role(db, user.id)
    is_admin = role_code in ADMIN_ROLES

    # Enforce strict Door separation without revealing role mismatch on wrong door
    if door == "staff" and not is_admin:
        _record_failed_attempt(db, lock_key)
        raise AppError(
            message="Invalid credentials. Please check your details and try again.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )
    if door == "citizen" and is_admin:
        raise AppError(
            message="Government officials must sign in through the Staff / Admin Login portal.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )

    if not is_admin and user.account_status == AccountStatus.PENDING_VERIFICATION:
        raise AppError(
            message="Please verify your email with the OTP sent to you before signing in.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
            details={
                "verification_required": True,
                "email_masked": mask_email(user.email_normalized),
            },
        )

    # All 3 admin roles REQUIRE mandatory single-use Email OTP MFA on EVERY login!
    if is_admin:
        if not user.email_normalized:
            raise AppError(
                message="Official email is missing on this staff account.",
                error_code=ErrorCode.POLICY_CONFLICT,
                status_code=403,
            )
        cooldown = _create_and_send_otp(db, user=user, purpose=OtpPurpose.STAFF_LOGIN_MFA)
        _write_security_event(
            db,
            user_id=user.id,
            event_type="STAFF_MFA_CHALLENGE_SENT",
            severity="INFO",
            metadata_safe={"role": role_code.value},
            correlation_id=correlation_id,
        )
        db.commit()
        return (
            {
                "mfa_required": True,
                "email_masked": mask_email(user.email_normalized),
                "resend_cooldown_seconds": cooldown,
            },
            None,
            202,
        )

    # Citizen login: immediate HttpOnly session (NO routine login OTP!)
    _clear_lockout(db, lock_key)
    issued = _issue_session(db, user, device_label)
    _write_audit(
        db,
        actor_type=_actor_for_role(role_code),
        actor_id=user.id,
        action="LOGIN_SUCCESS",
        entity_type="session",
        entity_id=str(issued.session.id),
        correlation_id=correlation_id,
    )
    db.commit()
    return (
        {
            "mfa_required": False,
            "csrf_token": issued.csrf_token,
            "user": build_user_profile(db, user),
        },
        issued,
        200,
    )


def verify_otp_action(
    db: Session,
    *,
    email: str,
    purpose_str: str,
    otp_code: str,
    device_label: str,
    correlation_id: str,
) -> tuple[dict[str, Any], IssuedSession | None]:
    purpose = OtpPurpose(purpose_str)
    clean_email = normalize_email(email)
    user = db.scalar(select(User).where(User.email_normalized == clean_email))
    if not user:
        raise AppError(
            message="Invalid or expired verification code.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    _verify_and_consume_otp(db, user=user, purpose=purpose, otp_code=otp_code)
    now = datetime.now(UTC)

    if purpose == OtpPurpose.SIGNUP:
        user.email_verified_at = now
        user.account_status = AccountStatus.ACTIVE
        _clear_lockout(db, clean_email)
        role_code = resolve_primary_role(db, user.id)
        _write_audit(
            db,
            actor_type=_actor_for_role(role_code),
            actor_id=user.id,
            action="EMAIL_VERIFIED_SIGNUP",
            entity_type="user",
            entity_id=str(user.id),
            correlation_id=correlation_id,
        )
        db.commit()
        return (
            {
                "verified": True,
                "purpose": purpose.value,
                "user": build_user_profile(db, user),
            },
            None,
        )

    if purpose == OtpPurpose.STAFF_LOGIN_MFA:
        role_code = resolve_primary_role(db, user.id)
        if role_code not in ADMIN_ROLES:
            raise AppError(
                message="Invalid verification context.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )
        if user.email_verified_at is None:
            user.email_verified_at = now
        _clear_lockout(db, clean_email)
        issued = _issue_session(db, user, device_label)
        _write_audit(
            db,
            actor_type=_actor_for_role(role_code),
            actor_id=user.id,
            action="STAFF_MFA_LOGIN_SUCCESS",
            entity_type="session",
            entity_id=str(issued.session.id),
            correlation_id=correlation_id,
        )
        db.commit()
        return (
            {
                "verified": True,
                "purpose": purpose.value,
                "csrf_token": issued.csrf_token,
                "user": build_user_profile(db, user),
            },
            issued,
        )

    db.commit()
    return ({"verified": True, "purpose": purpose.value}, None)


def resend_otp_code(db: Session, *, email: str, purpose_str: str) -> dict[str, Any]:
    purpose = OtpPurpose(purpose_str)
    clean_email = normalize_email(email)
    _check_lockout(db, clean_email)
    user = db.scalar(select(User).where(User.email_normalized == clean_email))
    settings = get_settings()
    if not user:
        # Neutral response avoids account enumeration
        return {
            "sent": True,
            "resend_cooldown_seconds": settings.otp_resend_cooldown_seconds,
        }
    cooldown = _create_and_send_otp(db, user=user, purpose=purpose, enforce_cooldown=True)
    db.commit()
    return {
        "sent": True,
        "email_masked": mask_email(clean_email),
        "resend_cooldown_seconds": cooldown,
    }


def _verify_google_id_token_via_tokeninfo(id_token: str) -> dict[str, Any]:
    """Verify a Google Identity Services ID token over HTTPS against Google's tokeninfo endpoint."""
    settings = get_settings()
    if not settings.google_client_id:
        raise AppError(
            message="Google Sign-In is not configured on this server.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )
    url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode(
        {"id_token": id_token}
    )
    req = urllib.request.Request(
        url,
        headers={"Accept": "application/json", "User-Agent": "JanMitra-API/1.0"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:  # noqa: S310
            claims = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise AppError(
            message="Google sign-in token is invalid or expired. Please try again.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        ) from exc
    except (OSError, ValueError) as exc:
        raise AppError(
            message="Could not verify Google sign-in right now. Please retry.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc

    aud = str(claims.get("aud", "")).strip()
    iss = str(claims.get("iss", "")).strip()
    exp_raw = claims.get("exp")
    if aud != settings.google_client_id:
        raise AppError(
            message="Google token audience does not match this portal.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )
    if iss not in {"accounts.google.com", "https://accounts.google.com"}:
        raise AppError(
            message="Google identity issuer could not be verified.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )
    try:
        exp_ts = int(exp_raw)
    except (TypeError, ValueError) as exc:
        raise AppError(
            message="Google sign-in token expiry is invalid.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        ) from exc
    if exp_ts <= int(datetime.now(UTC).timestamp()):
        raise AppError(
            message="Google sign-in token has expired. Please try again.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    email_verified_val = claims.get("email_verified")
    email_verified = email_verified_val is True or str(email_verified_val).lower() == "true"
    return {
        "sub": str(claims.get("sub", "")).strip(),
        "email": str(claims.get("email", "")).strip(),
        "email_verified": email_verified,
        "name": str(claims.get("name", "")).strip(),
    }


def login_with_google(
    db: Session,
    *,
    id_token: str,
    device_label: str,
    correlation_id: str,
) -> tuple[dict[str, Any], IssuedSession]:
    settings = get_settings()
    if _google_verifier is not None:
        claims = _google_verifier(id_token)
    elif settings.google_client_id:
        claims = _verify_google_id_token_via_tokeninfo(id_token)
    else:
        raise AppError(
            message="Google Sign-In is not configured on this server.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )
    subject = str(claims.get("sub", "")).strip()
    email = normalize_email(str(claims.get("email", "")))
    email_verified = bool(claims.get("email_verified"))
    name = str(claims.get("name", "")).strip()
    if not subject or not email or not email_verified:
        raise AppError(
            message="Google identity could not be verified.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    identity = db.scalar(
        select(AuthIdentity).where(
            AuthIdentity.provider == AuthProvider.GOOGLE,
            AuthIdentity.provider_subject == subject,
        )
    )
    if identity:
        user = db.get(User, identity.user_id)
        if not user:
            raise AppError(
                message="Account unavailable.",
                error_code=ErrorCode.UNAUTHORIZED,
                status_code=401,
            )
    else:
        # Never link solely by display name — match verified email only
        user = db.scalar(select(User).where(User.email_normalized == email))
        if user and resolve_primary_role(db, user.id) in ADMIN_ROLES:
            raise AppError(
                message="Google Sign-In is restricted to Citizen accounts.",
                error_code=ErrorCode.FORBIDDEN,
                status_code=403,
            )
        if not user:
            citizen_role = db.scalar(select(Role).where(Role.code == RoleCode.CITIZEN))
            if not citizen_role:
                raise AppError(
                    message="Citizen role is not initialized.",
                    error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
                    status_code=503,
                )
            user = User(
                display_name=name[:160],
                email_normalized=email,
                email_verified_at=datetime.now(UTC),
                account_status=AccountStatus.ACTIVE,
                preferred_language="en",
            )
            db.add(user)
            db.flush()
            db.add(UserRoleAssignment(user_id=user.id, role_id=citizen_role.id, status="ACTIVE"))
        db.add(
            AuthIdentity(
                user_id=user.id,
                provider=AuthProvider.GOOGLE,
                provider_subject=subject,
            )
        )
        db.flush()

    issued = _issue_session(db, user, device_label)
    _write_audit(
        db,
        actor_type=ActorType.CITIZEN,
        actor_id=user.id,
        action="GOOGLE_LOGIN_SUCCESS",
        entity_type="session",
        entity_id=str(issued.session.id),
        correlation_id=correlation_id,
    )
    db.commit()
    return (
        {
            "csrf_token": issued.csrf_token,
            "user": build_user_profile(db, user),
        },
        issued,
    )


def complete_google_onboarding(
    db: Session,
    *,
    user: User,
    display_name: str,
    mobile: str,
    correlation_id: str,
) -> dict[str, Any]:
    clean_name = display_name.strip()
    mobile_e164 = normalize_indian_mobile(mobile)
    if len(clean_name) < 2:
        raise AppError(
            message="Please enter your full name.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if not mobile_e164:
        raise AppError(
            message="Please enter a valid 10-digit Indian mobile number.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    existing = db.scalar(select(User).where(User.mobile_e164 == mobile_e164, User.id != user.id))
    if existing:
        raise AppError(
            message="This mobile number is already registered with another account.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )
    user.display_name = clean_name
    user.mobile_e164 = mobile_e164
    _write_audit(
        db,
        actor_type=ActorType.CITIZEN,
        actor_id=user.id,
        action="GOOGLE_ONBOARDING_COMPLETED",
        entity_type="user",
        entity_id=str(user.id),
        correlation_id=correlation_id,
    )
    db.commit()
    return {"user": build_user_profile(db, user)}


def request_forgot_password(db: Session, *, email: str) -> dict[str, Any]:
    settings = get_settings()
    clean_email = normalize_email(email)
    user = db.scalar(select(User).where(User.email_normalized == clean_email))
    if user and user.account_status not in {AccountStatus.BLOCKED, AccountStatus.DEACTIVATED}:
        _create_and_send_otp(db, user=user, purpose=OtpPurpose.PASSWORD_RESET)
        db.commit()
    return {
        "sent": True,
        "message": "If an account exists for that email, a reset OTP has been sent.",
        "resend_cooldown_seconds": settings.otp_resend_cooldown_seconds,
    }


def reset_password_with_otp(
    db: Session,
    *,
    email: str,
    otp_code: str,
    new_password: str,
    confirm_password: str,
    correlation_id: str,
) -> dict[str, Any]:
    if new_password != confirm_password:
        raise AppError(
            message="New password and confirm password do not match.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    policy_err = validate_password_policy(new_password)
    if policy_err:
        raise AppError(message=policy_err, error_code=ErrorCode.VALIDATION_ERROR, status_code=422)

    clean_email = normalize_email(email)
    user = db.scalar(select(User).where(User.email_normalized == clean_email))
    if not user:
        raise AppError(
            message="Invalid or expired verification code.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )

    _verify_and_consume_otp(db, user=user, purpose=OtpPurpose.PASSWORD_RESET, otp_code=otp_code)
    _clear_lockout(db, clean_email)
    user.password_hash = hash_password(new_password)
    now = datetime.now(UTC)
    for sess in db.scalars(
        select(DbSession).where(DbSession.user_id == user.id, DbSession.revoked_at.is_(None))
    ).all():
        sess.revoked_at = now
        sess.revoked_reason = "PASSWORD_RESET"

    role_code = resolve_primary_role(db, user.id)
    _write_audit(
        db,
        actor_type=_actor_for_role(role_code),
        actor_id=user.id,
        action="PASSWORD_RESET",
        entity_type="user",
        entity_id=str(user.id),
        correlation_id=correlation_id,
    )
    db.commit()
    return {"reset": True}


def change_password(
    db: Session,
    *,
    user: User,
    current_session: DbSession,
    current_password: str,
    new_password: str,
    confirm_password: str,
    revoke_other_sessions: bool,
    correlation_id: str,
) -> dict[str, Any]:
    if not verify_password(user.password_hash, current_password):
        raise AppError(
            message="Current password is incorrect.",
            error_code=ErrorCode.UNAUTHORIZED,
            status_code=401,
        )
    if new_password != confirm_password:
        raise AppError(
            message="New password and confirm password do not match.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if current_password == new_password:
        raise AppError(
            message="New password must be different from your current password.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    policy_err = validate_password_policy(new_password)
    if policy_err:
        raise AppError(message=policy_err, error_code=ErrorCode.VALIDATION_ERROR, status_code=422)

    user.password_hash = hash_password(new_password)
    now = datetime.now(UTC)
    revoked_count = 0
    if revoke_other_sessions:
        others = db.scalars(
            select(DbSession).where(
                DbSession.user_id == user.id,
                DbSession.id != current_session.id,
                DbSession.revoked_at.is_(None),
            )
        ).all()
        for sess in others:
            sess.revoked_at = now
            sess.revoked_reason = "PASSWORD_CHANGED"
            revoked_count += 1

    role_code = resolve_primary_role(db, user.id)
    _write_audit(
        db,
        actor_type=_actor_for_role(role_code),
        actor_id=user.id,
        action="PASSWORD_CHANGED",
        entity_type="user",
        entity_id=str(user.id),
        correlation_id=correlation_id,
    )
    if user.email_normalized:
        send_email(
            to_email=user.email_normalized,
            subject="JanMitra AI security alert: password changed",
            body_text=(
                "Your JanMitra AI account password was just changed. "
                "If this was not you, reset your password immediately."
            ),
            template_kind="password_changed_alert",
        )
    db.commit()
    return {"changed": True, "revoked_other_sessions": revoked_count}


def list_active_sessions(
    db: Session,
    *,
    user_id: uuid.UUID,
    current_session_id: uuid.UUID,
) -> list[dict[str, Any]]:
    now = datetime.now(UTC)
    rows = db.scalars(
        select(DbSession)
        .where(
            DbSession.user_id == user_id,
            DbSession.revoked_at.is_(None),
        )
        .order_by(DbSession.last_active_at.desc())
    ).all()
    items = []
    for sess in rows:
        if ensure_utc(sess.expires_at) <= now:  # type: ignore[operator]
            continue
        items.append(
            {
                "id": str(sess.id),
                "device_label": sess.device_label,
                "client_type": sess.client_type.value,
                "issued_at": ensure_utc(sess.issued_at).isoformat(),  # type: ignore[union-attr]
                "last_active_at": ensure_utc(sess.last_active_at).isoformat(),  # type: ignore[union-attr]
                "is_current": sess.id == current_session_id,
            }
        )
    return items


def revoke_session_by_id(
    db: Session,
    *,
    user_id: uuid.UUID,
    session_id: uuid.UUID,
    correlation_id: str,
) -> dict[str, Any]:
    sess = db.scalar(
        select(DbSession).where(DbSession.id == session_id, DbSession.user_id == user_id)
    )
    if not sess:
        raise AppError(
            message="Session not found.", error_code=ErrorCode.NOT_FOUND, status_code=404
        )
    if sess.revoked_at is None:
        sess.revoked_at = datetime.now(UTC)
        sess.revoked_reason = "USER_REVOKED"
        _write_audit(
            db,
            actor_type=_actor_for_role(resolve_primary_role(db, user_id)),
            actor_id=user_id,
            action="SESSION_REVOKED",
            entity_type="session",
            entity_id=str(sess.id),
            correlation_id=correlation_id,
        )
        db.commit()
    return {"revoked": True, "id": str(sess.id)}


def revoke_other_sessions(
    db: Session,
    *,
    user_id: uuid.UUID,
    current_session_id: uuid.UUID,
    correlation_id: str,
) -> dict[str, Any]:
    now = datetime.now(UTC)
    others = db.scalars(
        select(DbSession).where(
            DbSession.user_id == user_id,
            DbSession.id != current_session_id,
            DbSession.revoked_at.is_(None),
        )
    ).all()
    for sess in others:
        sess.revoked_at = now
        sess.revoked_reason = "SIGN_OUT_OTHER_DEVICES"
    _write_audit(
        db,
        actor_type=_actor_for_role(resolve_primary_role(db, user_id)),
        actor_id=user_id,
        action="OTHER_SESSIONS_REVOKED",
        entity_type="user",
        entity_id=str(user_id),
        correlation_id=correlation_id,
    )
    db.commit()
    return {"revoked_count": len(others)}


def request_delete_account_otp(db: Session, *, user: User) -> dict[str, Any]:
    if resolve_primary_role(db, user.id) in ADMIN_ROLES:
        raise AppError(
            message="Staff and admin accounts cannot be self-deleted.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    cooldown = _create_and_send_otp(
        db,
        user=user,
        purpose=OtpPurpose.ACCOUNT_DELETE,
        enforce_cooldown=False,
    )
    db.commit()
    return {
        "sent": True,
        "email_masked": mask_email(user.email_normalized),
        "resend_cooldown_seconds": cooldown,
    }


def confirm_delete_account(
    db: Session,
    *,
    user: User,
    otp_code: str,
    reason: str,
    correlation_id: str,
) -> dict[str, Any]:
    """Anonymises citizen identity — NEVER deletes official grievance or audit history."""
    if resolve_primary_role(db, user.id) in ADMIN_ROLES:
        raise AppError(
            message="Staff and admin accounts cannot be self-deleted.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    _verify_and_consume_otp(
        db,
        user=user,
        purpose=OtpPurpose.ACCOUNT_DELETE,
        otp_code=otp_code,
    )
    now = datetime.now(UTC)
    user.display_name = "Deleted Citizen"
    user.email_normalized = None
    user.mobile_e164 = None
    user.password_hash = None
    user.account_status = AccountStatus.DEACTIVATED
    user.deleted_at = now
    for sess in db.scalars(
        select(DbSession).where(DbSession.user_id == user.id, DbSession.revoked_at.is_(None))
    ).all():
        sess.revoked_at = now
        sess.revoked_reason = "ACCOUNT_DELETED"

    _write_audit(
        db,
        actor_type=ActorType.CITIZEN,
        actor_id=user.id,
        action="CITIZEN_ACCOUNT_DELETED_ANONYMISED",
        entity_type="user",
        entity_id=str(user.id),
        reason=reason.strip()[:300] or "Self-requested account deletion",
        correlation_id=correlation_id,
    )
    db.commit()
    return {"deleted": True}
