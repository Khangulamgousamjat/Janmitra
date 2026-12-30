import re
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, RoleCode, SlaState
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Assignment, Grievance, SlaInstance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import Escalation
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
def wf_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "p9_uploads"))
    monkeypatch.setenv("APP_PROFILE", "hackfusion_demo")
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


def _create_staff_user(session_factory, email: str, role_code: RoleCode) -> str:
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
    s1 = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "StaffPass1!", "door": "staff"},
    )
    assert s1.status_code == 202
    s2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": _extract_otp(email)},
    )
    assert s2.status_code == 200
    return {"X-CSRF-Token": s2.json()["data"]["csrf_token"]}


def _create_grievance(client: TestClient, idem_key: str) -> str:
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "guest_email": "wf@example.com",
            "guest_mobile": "9876543210",
        },
    )
    sub = client.post(
        "/api/v1/grievances",
        headers={
            "X-Guest-Draft-Token": d.json()["data"]["guest_draft_token"],
            "Idempotency-Key": idem_key,
        },
        json={
            "draft_id": d.json()["data"]["id"],
            "title": "Water valve broken",
            "description": "Main water valve leaking continuously on Station Road.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    return sub.json()["data"]["public_reference"]


def test_worker_rejection_safeguard_assignment_409_and_idempotent_sla_escalation(wf_env) -> None:
    client, session_factory = wf_env
    worker_id = _create_staff_user(
        session_factory,
        "worker@gov.invalid",
        RoleCode.DISTRICT_MUNICIPAL_ADMIN,
    )
    lead_id = _create_staff_user(session_factory, "lead@gov.invalid", RoleCode.STATE_ADMIN)
    ref = _create_grievance(client, "idem-p9-001")

    # 1. State Admin assigns to worker (PRIMARY)
    lead_csrf = _login_staff(client, "lead@gov.invalid")
    asn1 = client.post(
        f"/api/v1/grievances/{ref}/assign",
        headers=lead_csrf,
        json={
            "assignee_user_id": worker_id,
            "assignment_type": "PRIMARY",
            "reason": "Initial field assignment.",
            "expected_version": 1,
        },
    )
    assert asn1.status_code == 200
    assert asn1.json()["data"]["status"] == "ASSIGNED"
    assert asn1.json()["data"]["version"] == 2

    # Stale expected_version returns 409 CONFLICT
    assert (
        client.post(
            f"/api/v1/grievances/{ref}/assign",
            headers=lead_csrf,
            json={
                "assignee_user_id": lead_id,
                "assignment_type": "PRIMARY",
                "reason": "Stale attempt",
                "expected_version": 1,
            },
        ).status_code
        == 409
    )

    # Reassignment preserves at most ONE active PRIMARY assignee
    asn2 = client.post(
        f"/api/v1/grievances/{ref}/assign",
        headers=lead_csrf,
        json={
            "assignee_user_id": lead_id,
            "assignment_type": "PRIMARY",
            "reason": "Escalated reassignment.",
            "expected_version": 2,
        },
    )
    assert asn2.status_code == 200
    with session_factory() as db:
        active_primaries = db.scalars(select(Assignment).where(Assignment.active.is_(True))).all()
        assert len(active_primaries) == 1

    # 2. Worker logs in: direct REJECT blocked (403); RECOMMEND_REJECTION allowed!
    worker_csrf = _login_staff(client, "worker@gov.invalid")
    assert (
        client.post(
            f"/api/v1/grievances/{ref}/actions",
            headers=worker_csrf,
            json={"action": "REJECT", "reason": "Trying direct reject", "expected_version": 3},
        ).status_code
        == 403
    )
    rec = client.post(
        f"/api/v1/grievances/{ref}/actions",
        headers=worker_csrf,
        json={
            "action": "RECOMMEND_REJECTION",
            "reason": "Duplicate outside municipal limit.",
            "expected_version": 3,
        },
    )
    assert rec.status_code == 200
    assert rec.json()["data"]["status"] == "ASSIGNED"

    # Worker blocked from audit/escalation endpoints (no audit.read flag!)
    assert client.get("/api/v1/admin/audit-events").status_code == 403
    assert client.post("/api/v1/admin/sla/run-escalations", headers=worker_csrf).status_code == 403

    # 3. Officer clarification keeps SLA ticking unmodified
    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
        sla_before = db.scalar(
            select(SlaInstance).where(SlaInstance.grievance_id == grv.id)
        ).resolution_due_at
    clar = client.post(
        f"/api/v1/grievances/{ref}/clarifications",
        headers=worker_csrf,
        json={"question": "Please confirm nearest house number."},
    )
    assert clar.status_code == 201
    assert clar.json()["data"]["guest_clarification_token"] is not None
    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
        sla_after = db.scalar(
            select(SlaInstance).where(SlaInstance.grievance_id == grv.id)
        ).resolution_due_at
        assert sla_after == sla_before

    # 4. State Admin approves rejection & verifies idempotent SLA escalation job
    lead_csrf = _login_staff(client, "lead@gov.invalid")
    rej = client.post(
        f"/api/v1/grievances/{ref}/actions",
        headers=lead_csrf,
        json={
            "action": "REJECT",
            "reason": "Verified out-of-scope jurisdiction.",
            "expected_version": 4,
        },
    )
    assert rej.status_code == 200
    assert rej.json()["data"]["status"] == "REJECTED"

    # Force SLA overdue and run escalation job TWICE — must stay idempotent!
    with session_factory() as db:
        sla = db.scalar(select(SlaInstance))
        sla.state = SlaState.ACTIVE
        sla.resolution_due_at = datetime.now(UTC) - timedelta(hours=2)
        db.commit()

    run1 = client.post("/api/v1/admin/sla/run-escalations", headers=lead_csrf)
    assert run1.status_code == 200
    assert run1.json()["data"]["escalations_created"] == 1

    run2 = client.post("/api/v1/admin/sla/run-escalations", headers=lead_csrf)
    assert run2.status_code == 200
    assert run2.json()["data"]["escalations_created"] == 0
    with session_factory() as db:
        assert len(db.scalars(select(Escalation)).all()) == 1

    # Audit & Outbox readable by State Admin
    assert client.get("/api/v1/admin/audit-events").status_code == 200
    assert client.get("/api/v1/admin/notifications/outbox").status_code == 200
