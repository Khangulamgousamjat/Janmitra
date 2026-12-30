import re
from pathlib import Path
from typing import Annotated

import pytest
from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api.deps import AuthContext, require_roles
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.governance import AuditEvent
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.services import auth_service
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


def _extract_latest_otp(to_email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == to_email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"No OTP email found for {to_email}")


@pytest.fixture()
def auth_client():
    clear_mock_outbox()
    auth_service.set_google_token_verifier(None)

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

    # Probe endpoint strictly to verify negative RBAC server guard (Citizen -> 403)
    state_dep = Depends(require_roles(RoleCode.STATE_ADMIN))

    @app.get("/api/v1/_test/state-only")
    def _state_only(ctx: Annotated[AuthContext, state_dep]):
        return {"role": ctx.role.value}

    def _override_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    client = TestClient(app)
    yield client, TestingSession
    auth_service.set_google_token_verifier(None)
    clear_mock_outbox()


def _seed_admin(session_factory, email: str, password: str, role_code: RoleCode) -> None:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        assert role is not None
        user = User(
            display_name=f"Test {role_code.value}",
            email_normalized=email,
            password_hash=hash_password(password),
            email_verified_at=None,
            account_status=AccountStatus.ACTIVE,
            preferred_language="en",
        )
        db.add(user)
        db.flush()
        db.add(
            AuthIdentity(
                user_id=user.id, provider=AuthProvider.EMAIL_PASSWORD, provider_subject=email
            )
        )
        db.add(UserRoleAssignment(user_id=user.id, role_id=role.id, status="ACTIVE"))
        db.commit()


def test_citizen_register_otp_login_password_spaces_and_logout(auth_client) -> None:
    client, _ = auth_client
    pwd = "  CitizenPass1!  "  # Leading/trailing spaces MUST be preserved!

    res = client.post(
        "/api/v1/auth/register",
        json={
            "display_name": "Asha Patil",
            "email": "asha@example.com",
            "mobile": "9876543210",
            "password": pwd,
            "confirm_password": pwd,
            "preferred_language": "mr",
        },
    )
    assert res.status_code == 201
    assert res.json()["data"]["verification_required"] is True

    # Unverified citizen cannot login yet
    unverified_login = client.post(
        "/api/v1/auth/login",
        json={"identifier": "asha@example.com", "password": pwd, "door": "citizen"},
    )
    assert unverified_login.status_code == 403

    # Resend cooldown enforced immediately
    cooldown_res = client.post(
        "/api/v1/auth/resend-otp",
        json={"email": "asha@example.com", "purpose": "SIGNUP"},
    )
    assert cooldown_res.status_code == 429

    # Wrong OTP rejected
    otp = _extract_latest_otp("asha@example.com")
    wrong_otp = "000000" if otp != "000000" else "999999"
    assert (
        client.post(
            "/api/v1/auth/verify-otp",
            json={"email": "asha@example.com", "purpose": "SIGNUP", "otp": wrong_otp},
        ).status_code
        == 401
    )

    # Valid OTP activates account
    verify_res = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": "asha@example.com", "purpose": "SIGNUP", "otp": otp},
    )
    assert verify_res.status_code == 200

    # Trimmed password MUST fail! Exact spaced password MUST succeed!
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"identifier": "asha@example.com", "password": pwd.strip(), "door": "citizen"},
        ).status_code
        == 401
    )
    login_res = client.post(
        "/api/v1/auth/login",
        json={"identifier": "9876543210", "password": pwd, "door": "citizen"},
    )
    assert login_res.status_code == 200
    csrf = login_res.json()["data"]["csrf_token"]
    assert login_res.json()["data"]["user"]["role"] == "citizen"

    # Citizen blocked (403) from state_admin endpoint
    assert client.get("/api/v1/_test/state-only").status_code == 403

    # CSRF enforced on unsafe logout
    assert client.post("/api/v1/auth/logout").status_code == 403
    assert client.post("/api/v1/auth/logout", headers={"X-CSRF-Token": csrf}).status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401


@pytest.mark.parametrize(
    ("role_code", "expected_workspace"),
    [
        (RoleCode.DISTRICT_MUNICIPAL_ADMIN, "/admin/local"),
        (RoleCode.STATE_ADMIN, "/admin/state"),
        (RoleCode.DEVELOPER_MAIN_ADMIN, "/admin/main"),
    ],
)
def test_all_admin_roles_require_email_otp_mfa_and_resolve_db_role(
    auth_client,
    role_code: RoleCode,
    expected_workspace: str,
) -> None:
    client, session_factory = auth_client
    email = f"{role_code.value}@gov.invalid"
    _seed_admin(session_factory, email, "StrongStaffPass1!", role_code)

    # Admin blocked from citizen door
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"identifier": email, "password": "StrongStaffPass1!", "door": "citizen"},
        ).status_code
        == 403
    )

    # Door 2 returns 202 MFA_REQUIRED with NO session cookie!
    step1 = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": email,
            "password": "StrongStaffPass1!",
            "door": "staff",
            "role": "citizen",  # Client-supplied role MUST be ignored!
        },
    )
    assert step1.status_code == 202
    assert step1.json()["data"]["mfa_required"] is True
    assert client.get("/api/v1/auth/me").status_code == 401

    otp = _extract_latest_otp(email)
    step2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )
    assert step2.status_code == 200
    user = step2.json()["data"]["user"]
    assert user["role"] == role_code.value
    assert user["workspace_path"] == expected_workspace

    # Admin accounts cannot self-delete
    csrf = step2.json()["data"]["csrf_token"]
    assert (
        client.post(
            "/api/v1/account/delete/request-otp", headers={"X-CSRF-Token": csrf}
        ).status_code
        == 403
    )


def test_brute_force_lockout_after_five_failures(auth_client) -> None:
    client, session_factory = auth_client
    _seed_admin(session_factory, "locktest@gov.invalid", "CorrectPass1!", RoleCode.STATE_ADMIN)

    for _ in range(4):
        r = client.post(
            "/api/v1/auth/login",
            json={"identifier": "locktest@gov.invalid", "password": "Wrong", "door": "staff"},
        )
        assert r.status_code == 401

    r5 = client.post(
        "/api/v1/auth/login",
        json={"identifier": "locktest@gov.invalid", "password": "Wrong", "door": "staff"},
    )
    assert r5.status_code == 423
    assert r5.json()["data"]["retry_after_seconds"] > 0

    # Even the CORRECT password is rejected while locked
    r_locked = client.post(
        "/api/v1/auth/login",
        json={"identifier": "locktest@gov.invalid", "password": "CorrectPass1!", "door": "staff"},
    )
    assert r_locked.status_code == 423


def test_change_password_sessions_and_citizen_otp_account_delete(auth_client) -> None:
    client, session_factory = auth_client
    client.post(
        "/api/v1/auth/register",
        json={
            "display_name": "Rohan Joshi",
            "email": "rohan@example.com",
            "mobile": "9812345678",
            "password": "OldPassword1!",
            "confirm_password": "OldPassword1!",
        },
    )
    client.post(
        "/api/v1/auth/verify-otp",
        json={
            "email": "rohan@example.com",
            "purpose": "SIGNUP",
            "otp": _extract_latest_otp("rohan@example.com"),
        },
    )

    # Device 1 login
    client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "rohan@example.com",
            "password": "OldPassword1!",
            "door": "citizen",
            "device_label": "Phone",
        },
    )
    d1_cookie = client.cookies.get("jm_session")
    assert d1_cookie

    # Device 2 login (using fresh TestClient to keep separate cookies)
    d2 = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "rohan@example.com",
            "password": "OldPassword1!",
            "door": "citizen",
            "device_label": "Laptop",
        },
    )
    csrf = d2.json()["data"]["csrf_token"]

    sessions_res = client.get("/api/v1/auth/sessions")
    assert sessions_res.status_code == 200
    assert sessions_res.json()["data"]["total"] == 2

    # Change password revokes Device 1 session & emits audit log without secrets
    chg = client.post(
        "/api/v1/auth/change-password",
        headers={"X-CSRF-Token": csrf},
        json={
            "current_password": "OldPassword1!",
            "new_password": "NewPassword2!",
            "confirm_password": "NewPassword2!",
            "revoke_other_sessions": True,
        },
    )
    assert chg.status_code == 200
    assert chg.json()["data"]["revoked_other_sessions"] == 1

    with session_factory() as db:
        audits = db.scalars(select(AuditEvent).where(AuditEvent.action == "PASSWORD_CHANGED")).all()
        assert len(audits) == 1
        assert "NewPassword2!" not in str(audits[0].after_json)
        assert "OldPassword1!" not in str(audits[0].before_json)

    # Citizen OTP Delete Account anonymises identity while keeping audit events
    del_otp_req = client.post(
        "/api/v1/account/delete/request-otp",
        headers={"X-CSRF-Token": csrf},
    )
    assert del_otp_req.status_code == 200
    del_otp = _extract_latest_otp("rohan@example.com")
    del_res = client.request(
        "DELETE",
        "/api/v1/account",
        headers={"X-CSRF-Token": csrf},
        json={"otp": del_otp, "reason": "Testing privacy deletion"},
    )
    assert del_res.status_code == 200
    assert client.get("/api/v1/auth/me").status_code == 401

    with session_factory() as db:
        u = db.scalar(select(User).where(User.display_name == "Deleted Citizen"))
        assert u is not None
        assert u.email_normalized is None
        assert u.account_status == AccountStatus.DEACTIVATED
        assert db.scalar(
            select(AuditEvent).where(AuditEvent.action == "CITIZEN_ACCOUNT_DELETED_ANONYMISED")
        )


def test_google_auth_safe_unconfigured_and_onboarding_gate(auth_client) -> None:
    client, _ = auth_client
    # Unconfigured returns clean 503
    assert (
        client.post("/api/v1/auth/google", json={"id_token": "fake-google-token"}).status_code
        == 503
    )

    # With verified adapter injected, flags missing mobile for onboarding
    auth_service.set_google_token_verifier(
        lambda _tok: {
            "sub": "g-sub-123",
            "email": "googleuser@example.com",
            "email_verified": True,
            "name": "Meera Nair",
        }
    )
    g_res = client.post("/api/v1/auth/google", json={"id_token": "verified-token-value"})
    assert g_res.status_code == 200
    assert g_res.json()["data"]["user"]["must_complete_profile"] is True
    csrf = g_res.json()["data"]["csrf_token"]

    onb = client.post(
        "/api/v1/auth/google/onboarding",
        headers={"X-CSRF-Token": csrf},
        json={"display_name": "Meera Nair", "mobile": "9898989898"},
    )
    assert onb.status_code == 200
    assert onb.json()["data"]["user"]["must_complete_profile"] is False
    assert onb.json()["data"]["user"]["mobile_e164"] == "+919898989898"


def test_google_tokeninfo_verifier_checks_audience_and_expiry(
    auth_client, monkeypatch: pytest.MonkeyPatch
) -> None:
    import json
    import time
    from urllib import request as urllib_request

    from app.core.config import get_settings

    client, _ = auth_client
    auth_service.set_google_token_verifier(None)
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com")
    get_settings.cache_clear()

    class _FakeResp:
        def __init__(self, payload: dict) -> None:
            self._data = json.dumps(payload).encode("utf-8")

        def read(self) -> bytes:
            return self._data

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    # Wrong audience must be rejected with 401
    monkeypatch.setattr(
        urllib_request,
        "urlopen",
        lambda *_a, **_kw: _FakeResp(
            {
                "aud": "other-client.apps.googleusercontent.com",
                "iss": "https://accounts.google.com",
                "sub": "g-bad-aud",
                "email": "bad@example.com",
                "email_verified": "true",
                "exp": str(int(time.time()) + 3600),
            }
        ),
    )
    assert (
        client.post("/api/v1/auth/google", json={"id_token": "token-with-bad-aud"}).status_code
        == 401
    )

    # Matching audience & valid expiry succeeds
    monkeypatch.setattr(
        urllib_request,
        "urlopen",
        lambda *_a, **_kw: _FakeResp(
            {
                "aud": "test-client-id.apps.googleusercontent.com",
                "iss": "https://accounts.google.com",
                "sub": "g-good-123",
                "email": "realuser@example.com",
                "email_verified": "true",
                "name": "Ravi Joshi",
                "exp": str(int(time.time()) + 3600),
            }
        ),
    )
    ok = client.post("/api/v1/auth/google", json={"id_token": "valid-google-id-token"})
    assert ok.status_code == 200
    assert ok.json()["data"]["user"]["email"] == "realuser@example.com"


def test_mobile_bearer_auth_and_csrf_separation(auth_client) -> None:
    client, _ = auth_client
    client.post(
        "/api/v1/auth/register",
        json={
            "display_name": "Mobile Citizen",
            "email": "mobile@example.com",
            "mobile": "9822334455",
            "password": "MobileUser1!",
            "confirm_password": "MobileUser1!",
        },
    )
    client.post(
        "/api/v1/auth/verify-otp",
        json={
            "email": "mobile@example.com",
            "purpose": "SIGNUP",
            "otp": _extract_latest_otp("mobile@example.com"),
        },
    )

    # Mobile Bearer login returns opaque session token & sets NO browser cookies
    login_res = client.post(
        "/api/v1/auth/login",
        headers={"X-Client-Type": "MOBILE_BEARER"},
        json={
            "identifier": "mobile@example.com",
            "password": "MobileUser1!",
            "door": "citizen",
            "device_label": "Android Phone",
        },
    )
    assert login_res.status_code == 200
    token = login_res.json()["data"]["session_token"]
    assert token and login_res.json()["data"]["token_type"] == "bearer"
    assert "jm_session" not in login_res.cookies

    auth_hdr = {"Authorization": f"Bearer {token}"}
    assert client.get("/api/v1/auth/me", headers=auth_hdr).status_code == 200
    # Logout succeeds via Bearer token without CSRF header and revokes the session
    assert client.post("/api/v1/auth/logout", headers=auth_hdr).status_code == 200
    assert client.get("/api/v1/auth/me", headers=auth_hdr).status_code == 401
