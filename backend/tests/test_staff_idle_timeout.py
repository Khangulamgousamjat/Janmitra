"""Tests for staff/admin 30-min idle timeout and persistent citizen sessions."""

import re
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import ensure_utc, hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.identity import Session as DbSession
from app.services import auth_service
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


def _latest_otp(to_email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == to_email:
            match = re.search(r"\b(\d{6})\b", msg.body_text)
            if match:
                return match.group(1)
    raise AssertionError(f"No OTP email found for {to_email}")


@pytest.fixture()
def idle_client():
    clear_mock_outbox()
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )

    with TestingSession() as db:
        run_seed(db, MOCK_DATA_DIR)

    app = create_app()

    def _override_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    client = TestClient(app)
    yield client, TestingSession
    clear_mock_outbox()


def _seed_user(session_factory, email: str, password: str, role_code: RoleCode) -> None:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        assert role is not None
        user = User(
            display_name=f"Test {role_code.value}",
            email_normalized=email,
            password_hash=hash_password(password),
            email_verified_at=datetime.now(UTC),
            account_status=AccountStatus.ACTIVE,
            preferred_language="en",
        )
        db.add(user)
        db.flush()
        db.add(
            AuthIdentity(
                user_id=user.id,
                provider=AuthProvider.EMAIL_PASSWORD,
                provider_subject=email,
            )
        )
        db.add(UserRoleAssignment(user_id=user.id, role_id=role.id, status="ACTIVE"))
        db.commit()


def _login_staff(client: TestClient, email: str, password: str) -> str:
    step1 = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": password, "door": "staff"},
    )
    assert step1.status_code == 202
    otp = _latest_otp(email)
    step2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )
    assert step2.status_code == 200
    cookie_header = step2.headers.get("set-cookie", "")
    match = re.search(r"Max-Age=(\d+)", cookie_header, flags=re.IGNORECASE)
    assert match is not None
    assert int(match.group(1)) == auth_service.STAFF_SESSION_TTL_DAYS * 86400
    return step2.json()["data"]["csrf_token"]


def test_staff_session_revoked_after_30_min_idle(idle_client) -> None:
    client, session_factory = idle_client
    email = "main.idle@gov.invalid"
    _seed_user(session_factory, email, "StrongPass1!", RoleCode.DEVELOPER_MAIN_ADMIN)
    _login_staff(client, email, "StrongPass1!")

    # Healthy right after login.
    ok_res = client.get("/api/v1/auth/me")
    assert ok_res.status_code == 200

    # Simulate 31 minutes of inactivity.
    with session_factory() as db:
        sess = db.scalar(select(DbSession))
        assert sess is not None
        sess.last_active_at = datetime.now(UTC) - timedelta(minutes=31)
        db.commit()

    # Must return 401 and persist revocation reason IDLE_TIMEOUT_30M.
    expired_res = client.get("/api/v1/auth/me")
    assert expired_res.status_code == 401

    with session_factory() as db:
        sess = db.scalar(select(DbSession))
        assert sess is not None
        assert sess.revoked_at is not None
        assert sess.revoked_reason == "IDLE_TIMEOUT_30M"


def test_staff_activity_refreshes_but_skip_header_does_not(idle_client) -> None:
    client, session_factory = idle_client
    email = "state.idle@gov.invalid"
    _seed_user(session_factory, email, "StrongPass1!", RoleCode.STATE_ADMIN)
    _login_staff(client, email, "StrongPass1!")

    twenty_min_ago = datetime.now(UTC) - timedelta(minutes=20)
    with session_factory() as db:
        sess = db.scalar(select(DbSession))
        assert sess is not None
        sess.last_active_at = twenty_min_ago
        db.commit()

    # Passive header check must NOT push last_active_at forward.
    passive = client.get("/api/v1/auth/me", headers={"X-Skip-Idle-Refresh": "1"})
    assert passive.status_code == 200
    with session_factory() as db:
        sess = db.scalar(select(DbSession))
        assert sess is not None
        elapsed = (datetime.now(UTC) - ensure_utc(sess.last_active_at)).total_seconds()  # type: ignore[operator]
        assert elapsed >= 19 * 60

    # Real user action (without skip header) MUST refresh & commit last_active_at.
    active = client.get("/api/v1/auth/me")
    assert active.status_code == 200
    with session_factory() as db:
        sess = db.scalar(select(DbSession))
        assert sess is not None
        elapsed = (datetime.now(UTC) - ensure_utc(sess.last_active_at)).total_seconds()  # type: ignore[operator]
        assert elapsed < 30


def test_citizen_session_persists_365_days_with_no_idle_timeout(idle_client) -> None:
    client, session_factory = idle_client
    email = "citizen.persist@example.com"
    _seed_user(session_factory, email, "CitizenPass1!", RoleCode.CITIZEN)

    res = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "CitizenPass1!", "door": "citizen"},
    )
    assert res.status_code == 200
    cookie_header = res.headers.get("set-cookie", "")
    match = re.search(r"Max-Age=(\d+)", cookie_header, flags=re.IGNORECASE)
    assert match is not None
    assert int(match.group(1)) == auth_service.CITIZEN_SESSION_TTL_DAYS * 86400

    # Simulate 30 days of inactivity — citizen MUST stay logged in!
    with session_factory() as db:
        sess = db.scalar(select(DbSession))
        assert sess is not None
        sess.last_active_at = datetime.now(UTC) - timedelta(days=30)
        db.commit()

    still_ok = client.get("/api/v1/auth/me")
    assert still_ok.status_code == 200
    assert still_ok.json()["data"]["user"]["role"] == "citizen"
