"""Extension 05 (HackFusion 4.0): Silent Citizens & Poor Connectivity Tests.

Covers:
1. Unfinished draft save & resume
2. Offline disconnect + 3x retry with same Idempotency-Key => strictly 1 grievance & 1 reference
   (and /grievances/submissions/status/{key} returns the committed receipt)
3. Replaying same Idempotency-Key with a DIFFERENT payload returns 409 Conflict
4. Silent citizen on unanswered HIGH-priority ClarificationRequest => reminder sent + urgent
   Escalation raised + case remains OPEN + silence_treated_as_agreement=False
5. Double-running the silent-citizen sweep is strictly idempotent (0 duplicate reminders/escalations)
6. Silent citizen on RESOLVED_PENDING_CITIZEN_CONFIRMATION => reminder + SILENCE_NOT_CONSENT logged,
   case NEVER auto-closed as agreed!
"""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, GrievanceStatus, PriorityLevel, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.continuity import CitizenFollowUpReminder
from app.models.grievance import Grievance, GrievanceStatusHistory
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import ClarificationRequest, Escalation
from app.services.email_service import clear_mock_outbox, get_mock_outbox

OLD_MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data" / "old data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def ext5_env():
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


def _create_user(session_factory, email: str, role_code: RoleCode) -> str:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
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
        return str(u.id)


def _login_citizen(client: TestClient, email: str) -> dict[str, str]:
    r = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "TestPass1!", "door": "citizen"},
    )
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["data"]["csrf_token"]}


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


def test_extension05_offline_retry_and_silent_citizen_accountability(ext5_env):
    client, SessionFactory = ext5_env
    _create_user(SessionFactory, "citizen.ext5@janmitra.local", RoleCode.CITIZEN)
    staff_id = _create_user(SessionFactory, "admin.ext5@janmitra.local", RoleCode.DEVELOPER_MAIN_ADMIN)

    ch = _login_citizen(client, "citizen.ext5@janmitra.local")

    # 1. Save unfinished draft, resume later
    d = client.post(
        "/api/v1/grievances/drafts",
        headers=ch,
        json={"submission_mode": "REGISTERED_CITIZEN", "locale": "en", "payload": {"title": "Half-written report"}},
    )
    assert d.status_code == 201
    draft_id = d.json()["data"]["id"]
    resumed = client.get(f"/api/v1/grievances/drafts/{draft_id}", headers=ch)
    assert resumed.status_code == 200 and resumed.json()["data"]["payload"]["title"] == "Half-written report"

    # 2. Offline disconnect + 3x retry with SAME Idempotency-Key => strictly ONE case & ONE ref!
    idem_key = "offline-retry-key-ext5-001"
    pre = client.get(f"/api/v1/grievances/submissions/status/{idem_key}")
    assert pre.status_code == 200 and pre.json()["data"]["found"] is False

    body = {
        "draft_id": draft_id,
        "title": "Water leak reported offline",
        "description": "Main water pipe leaking on weak mobile network in Nanded.",
        "language": "en",
        "category_id": "C003",
        "state_code": "IN-MH",
        "district_code": "IN-MH-NANDED",
        "taluka_code": "IN-MH-NANDED-NANDED",
        "address": "Vazirabad",
        "landmark": "Near Tank",
        "accuracy_accepted": True,
        "evidence_relevance_accepted": True,
        "consequences_accepted": True,
    }
    r1 = client.post("/api/v1/grievances", headers={**ch, "Idempotency-Key": idem_key}, json=body)
    r2 = client.post("/api/v1/grievances", headers={**ch, "Idempotency-Key": idem_key}, json=body)
    r3 = client.post("/api/v1/grievances", headers={**ch, "Idempotency-Key": idem_key}, json=body)
    assert r1.status_code == r2.status_code == r3.status_code == 201
    ref1 = r1.json()["data"]["public_reference"]
    assert r2.json()["data"]["public_reference"] == ref1
    assert r3.json()["data"]["public_reference"] == ref1

    post_check = client.get(f"/api/v1/grievances/submissions/status/{idem_key}")
    assert post_check.status_code == 200 and post_check.json()["data"]["found"] is True
    assert post_check.json()["data"]["public_reference"] == ref1

    with SessionFactory() as db:
        assert int(db.scalar(select(func.count(Grievance.id))) or 0) == 1

    # 3. Same key with tampered payload => 409 Conflict
    tampered = {**body, "title": "Different tampered title"}
    rt = client.post("/api/v1/grievances", headers={**ch, "Idempotency-Key": idem_key}, json=tampered)
    assert rt.status_code == 409

    # 4. Silent citizen on unanswered urgent ClarificationRequest (backdated 60 hours)
    old_ts = datetime.now(UTC) - timedelta(hours=60)
    with SessionFactory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref1))
        grv.priority = PriorityLevel.HIGH
        import uuid as _u

        db.add(
            ClarificationRequest(
                grievance_id=grv.id,
                requested_by=_u.UUID(staff_id),
                question="Is water entering nearby houses?",
                status="OPEN",
                created_at=old_ts,
                updated_at=old_ts,
            )
        )
        db.commit()

    client.post("/api/v1/auth/logout", headers=ch)
    ah = _login_staff(client, "admin.ext5@janmitra.local")

    sw1 = client.post(
        "/api/v1/continuity/silent-citizens/sweep",
        headers=ah,
        json={"reminder_after_hours": 24, "escalate_after_hours": 48},
    )
    assert sw1.status_code == 200, sw1.text
    s1 = sw1.json()["data"]
    assert s1["reminders_sent"] == 1
    assert s1["urgent_escalations_created"] == 1
    assert s1["auto_closed_count"] == 0
    assert s1["silence_treated_as_agreement"] is False

    # 5. Double-run sweep => strictly idempotent (0 duplicate reminders/escalations!)
    sw2 = client.post(
        "/api/v1/continuity/silent-citizens/sweep",
        headers=ah,
        json={"reminder_after_hours": 24, "escalate_after_hours": 48},
    )
    assert sw2.status_code == 200
    assert sw2.json()["data"]["reminders_sent"] == 0
    assert sw2.json()["data"]["urgent_escalations_created"] == 0

    # 6. Silent citizen on RESOLVED_PENDING_CITIZEN_CONFIRMATION => NEVER auto-closed!
    with SessionFactory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref1))
        grv.status = GrievanceStatus.RESOLVED_PENDING_CITIZEN_CONFIRMATION
        db.add(
            GrievanceStatusHistory(
                grievance_id=grv.id,
                from_status=GrievanceStatus.IN_PROGRESS,
                to_status=GrievanceStatus.RESOLVED_PENDING_CITIZEN_CONFIRMATION,
                actor_type="SYSTEM",
                reason_code="TEST_PENDING",
                reason_text="Awaiting citizen confirmation.",
                created_at=old_ts,
            )
        )
        db.commit()

    sw3 = client.post(
        "/api/v1/continuity/silent-citizens/sweep",
        headers=ah,
        json={"reminder_after_hours": 24, "escalate_after_hours": 48},
    )
    assert sw3.status_code == 200
    assert sw3.json()["data"]["reminders_sent"] == 1
    assert sw3.json()["data"]["auto_closed_count"] == 0

    with SessionFactory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref1))
        assert grv.status == GrievanceStatus.RESOLVED_PENDING_CITIZEN_CONFIRMATION
        rems = db.scalars(select(CitizenFollowUpReminder)).all()
        assert len(rems) == 2 and all(r.silence_treated_as_agreement is False and r.case_auto_closed is False for r in rems)
        esc = db.scalar(select(Escalation).where(Escalation.escalation_type == "SILENT_CITIZEN_URGENT_REVIEW"))
        assert esc is not None
