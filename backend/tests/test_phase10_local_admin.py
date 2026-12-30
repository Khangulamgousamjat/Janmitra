import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.governance import DataAccessEvent
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def p10_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "p10_uploads"))
    get_settings.cache_clear()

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
    yield TestClient(app), TestingSession
    get_settings.cache_clear()
    clear_mock_outbox()


def _mk_staff(session_factory, email: str, role_code: RoleCode) -> str:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        u = User(
            display_name=email.split("@")[0],
            email_normalized=email,
            password_hash=hash_password("StaffPass1!"),
            account_status=AccountStatus.ACTIVE,
        )
        db.add(u)
        db.flush()
        db.add(
            AuthIdentity(
                user_id=u.id,
                provider=AuthProvider.EMAIL_PASSWORD,
                provider_subject=email,
            )
        )
        db.add(UserRoleAssignment(user_id=u.id, role_id=role.id, status="ACTIVE"))
        db.commit()
        return str(u.id)


def _login_staff(client: TestClient, email: str) -> dict[str, str]:
    client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "StaffPass1!", "door": "staff"},
    )
    s2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": _extract_otp(email)},
    )
    return {"X-CSRF-Token": s2.json()["data"]["csrf_token"]}


def test_worker_personal_only_kpis_vs_lead_scope_and_sensitive_access_audit(p10_env) -> None:
    client, session_factory = p10_env
    _mk_staff(session_factory, "field@gov.invalid", RoleCode.DISTRICT_MUNICIPAL_ADMIN)
    _mk_staff(session_factory, "statelead@gov.invalid", RoleCode.STATE_ADMIN)

    # Create a sensitive grievance (C010) with private address
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "guest_email": "private@example.com",
            "guest_mobile": "9876543210",
        },
    )
    ref = client.post(
        "/api/v1/grievances",
        headers={
            "X-Guest-Draft-Token": d.json()["data"]["guest_draft_token"],
            "Idempotency-Key": "idem-p10-sens",
        },
        json={
            "draft_id": d.json()["data"]["id"],
            "title": "Sensitive safety alert",
            "description": "Urgent safety issue requiring protected human handling.",
            "category_id": "C010",
            "address": "House 99 Private Lane",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    ).json()["data"]["public_reference"]

    # Worker (unassigned) sees PERSONAL_ONLY KPI = 0 and is BLOCKED from lead endpoints!
    _login_staff(client, "field@gov.invalid")
    w_dash = client.get("/api/v1/officer/dashboard")
    assert w_dash.status_code == 200
    assert w_dash.json()["data"]["scope_mode"] == "PERSONAL_ONLY"
    assert w_dash.json()["data"]["kpis"]["assigned_total"] == 0
    assert client.get("/api/v1/officer/map-summary").status_code == 403
    assert client.get("/api/v1/officer/duplicate-candidates").status_code == 403
    # Worker cannot directly inspect unassigned grievance detail (IDOR defense!)
    assert client.get(f"/api/v1/officer/grievances/{ref}").status_code == 403

    # Lead sees SCOPED_LEAD KPIs, assignable staff list, and privacy-safe map counts
    _login_staff(client, "statelead@gov.invalid")
    l_dash = client.get("/api/v1/officer/dashboard")
    assert l_dash.status_code == 200
    assert l_dash.json()["data"]["scope_mode"] == "SCOPED_LEAD"
    assert l_dash.json()["data"]["kpis"]["total"] == 1
    assert client.get("/api/v1/admin/local/staff-list").status_code == 200

    map_res = client.get("/api/v1/officer/map-summary")
    assert map_res.status_code == 200
    assert "private@example.com" not in map_res.text.lower()
    assert "house 99" not in map_res.text.lower()

    # Inspecting sensitive case MUST record a DataAccessEvent!
    det = client.get(f"/api/v1/officer/grievances/{ref}")
    assert det.status_code == 200
    with session_factory() as db:
        assert len(db.scalars(select(DataAccessEvent)).all()) == 1
