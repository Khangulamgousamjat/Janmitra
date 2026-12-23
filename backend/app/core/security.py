"""Security primitives for Phase 5 auth (Argon2id, HMAC digests, OTP, cookies, CSRF)."""

import hashlib
import hmac
import re
import secrets
from datetime import UTC, datetime

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError

SESSION_COOKIE_NAME = "jm_session"
CSRF_COOKIE_NAME = "jm_csrf"
CSRF_HEADER_NAME = "x-csrf-token"

_HASHER = PasswordHasher()
_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
_INDIAN_MOBILE_RE = re.compile(r"^[6-9]\d{9}$")


def hash_password(password: str) -> str:
    """Hash password with Argon2id. NEVER trim passwords."""
    return _HASHER.hash(password)


def verify_password(password_hash: str | None, candidate: str) -> bool:
    """Constant-time Argon2id verification. NEVER trims candidate."""
    if not password_hash or not candidate:
        return False
    try:
        return _HASHER.verify(password_hash, candidate)
    except (VerifyMismatchError, InvalidHashError):
        return False


def hmac_sha256_hex(secret_key: str, value: str) -> str:
    """Deterministic keyed HMAC-SHA256 hex digest for OTPs, tokens, and lockout identifiers."""
    return hmac.new(
        secret_key.encode("utf-8"),
        value.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def constant_time_equals(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def generate_numeric_otp(length: int = 6) -> str:
    upper = 10**length
    return str(secrets.randbelow(upper)).zfill(length)


def generate_opaque_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def derive_csrf_token(secret_key: str, raw_session_token: str) -> str:
    """Derive a per-session CSRF token bound to the HttpOnly session token."""
    return hmac_sha256_hex(secret_key, f"csrf:{raw_session_token}")[:40]


def normalize_email(raw: str) -> str:
    return raw.strip().lower()


def is_valid_email(raw: str) -> bool:
    return bool(_EMAIL_RE.match(raw.strip()))


def normalize_indian_mobile(raw: str) -> str | None:
    """Normalize valid 10-digit Indian mobile numbers to E.164 (+91XXXXXXXXXX)."""
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    if not _INDIAN_MOBILE_RE.match(digits):
        return None
    return f"+91{digits}"


def validate_password_policy(password: str) -> str | None:
    """Return user-safe error string if password fails policy, else None. Never trims."""
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if len(password) > 128:
        return "Password must not exceed 128 characters."
    if not re.search(r"[A-Z]", password):
        return "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return "Password must include at least one lowercase letter."
    if not re.search(r"\d", password):
        return "Password must include at least one number."
    return None


def mask_email(email: str | None) -> str:
    if not email or "@" not in email:
        return "your registered email"
    local, domain = email.split("@", 1)
    if len(local) <= 1:
        masked_local = "*"
    elif len(local) == 2:
        masked_local = f"{local[0]}*"
    else:
        masked_local = f"{local[0]}***{local[-1]}"
    return f"{masked_local}@{domain}"


def ensure_utc(dt: datetime | None) -> datetime | None:
    """Ensure datetimes returned by SQLite (naive) or PostgreSQL (aware) compare cleanly in UTC."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def remaining_seconds(target: datetime | None, now: datetime | None = None) -> int:
    if target is None:
        return 0
    ref = now or datetime.now(UTC)
    diff = (ensure_utc(target) - ensure_utc(ref)).total_seconds()  # type: ignore[operator]
    return max(0, int(diff))
