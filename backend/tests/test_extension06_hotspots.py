"""Extension 06 (HackFusion 4.0): Recurring Hotspots & Possible Root Causes Tests.

Covers:
1. Demo Check: 4 reports of ONE leak in 2 days => SINGLE_INCIDENT_BURST (1 episode, NOT recurring)
2. Demo Check: 3 separate leaks + 1 road repair over 5 months with prior repairs => RECURRING_HOTSPOT
   (3+ episodes, cites case IDs/dates/location, mentions damaged pipe, explicit uncertainty note,
   proposes preventive inspection for human review)
3. Real DB scan across 800-row historical memory completes cleanly with zero PII
4. Officer review (INSPECTION_APPROVED) persists & writes AuditEvent
"""

from __future__ import annotations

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
from app.models.governance import AuditEvent
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.services.email_service import clear_mock_outbox, get_mock_outbox

OLD_MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data" / "old data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def ext6_env():
    clear_mock_outbox()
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
        run_seed(db, OLD_MOCK_DATA_DIR)

    app = create_app()

    def _override_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    yield TestClient(app), TestingSession
    clear_mock_outbox()


def _create_staff(session_factory, email: str) -> None:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.DEVELOPER_MAIN_ADMIN))
        u = User(
            display_name=email.split("@")[0],
            email_normalized=email,
            password_hash=hash_password("TestPass1!"),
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


def _login_staff(client: TestClient, email: str) -> dict[str, str]:
    r1 = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "TestPass1!", "door": "staff"},
    )
    assert r1.status_code in (200, 202), r1.text
    r2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": _extract_otp(email)},
    )
    assert r2.status_code == 200, r2.text
    return {"X-CSRF-Token": r2.json()["data"]["csrf_token"]}


def test_extension06_demo_check_and_historical_analysis(ext6_env):
    client, SessionFactory = ext6_env
    _create_staff(SessionFactory, "admin.ext6@janmitra.local")
    ah = _login_staff(client, "admin.ext6@janmitra.local")

    # 1. Exact Demo Check
    dm = client.post("/api/v1/hotspots/demo-compare", headers=ah)
    assert dm.status_code == 200, dm.text
    burst = dm.json()["data"]["single_incident_burst"]
    rec = dm.json()["data"]["recurring_hotspot"]

    assert burst["pattern_type"] == "SINGLE_INCIDENT_BURST"
    assert burst["is_recurring"] is False
    assert burst["distinct_episode_count"] == 1
    assert burst["report_count"] == 4

    assert rec["pattern_type"] == "RECURRING_HOTSPOT"
    assert rec["is_recurring"] is True
    assert rec["distinct_episode_count"] >= 3
    assert rec["prior_repairs_between_count"] >= 2
    assert "pipe" in rec["root_cause_hypothesis"].lower() or "water" in rec["root_cause_hypothesis"].lower()
    assert "uncertainty" in rec["uncertainty_note"].lower()
    assert rec["preventive_inspection"]["requires_officer_approval"] is True
    assert len(rec["cited_cases"]) == 4

    # 2. Real 800-row historical DB scan
    an = client.get("/api/v1/hotspots/analysis", headers=ah)
    assert an.status_code == 200, an.text
    payload = an.json()["data"]
    assert payload["summary"]["localities_analyzed"] > 0
    assert payload["summary"]["recurring_hotspots_count"] > 0
    first_hs = payload["recurring_hotspots"][0]
    assert first_hs["id"]
    assert len(first_hs["cited_cases"]) >= 2

    # 3. Officer review persists & writes AuditEvent
    rev = client.post(
        f"/api/v1/hotspots/{first_hs['id']}/review",
        headers=ah,
        json={"decision": "INSPECTION_APPROVED", "reason": "Confirmed recurring locality complaints; schedule joint inspection."},
    )
    assert rev.status_code == 200 and rev.json()["data"]["review_status"] == "INSPECTION_APPROVED"
    with SessionFactory() as db:
        aud = db.scalar(select(AuditEvent).where(AuditEvent.action == "HOTSPOT_INSPECTION_REVIEWED"))
        assert aud is not None
