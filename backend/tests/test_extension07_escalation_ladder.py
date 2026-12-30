"""Extension 07 (HackFusion 4.0): Reopening & 3-Tier SLA Escalation Ladder Tests.

Uses a deterministic simulated clock to verify:
1. Dispute reopens SAME grievance ID (REOPENED), escalates DUTY_OFFICER -> SUPERVISOR,
   notifies supervisor, sets +24h deadline, preserves original age & evidence count
2. Repeating same dispute trigger => ALREADY_PROCESSED_NO_OP (strictly once!)
3. Simulated clock misses Supervisor deadline => SUPERVISOR -> SENIOR_OFFICER (+12h)
4. Repeating same clock tick => 0 duplicate escalations
5. Simulated clock misses Senior Officer deadline => flagged HUMAN_INTERVENTION
6. Full timeline under ONE ID retains original age, evidence count, all deadlines & reasons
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
from app.db.enums import (
    AccountStatus,
    ActorType,
    AuthProvider,
    EvidenceStage,
    FileKind,
    ProcessingStatus,
    RoleCode,
    ScanStatus,
)
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import EvidenceFile, Notification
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
def ext7_env():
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


def test_extension07_dispute_and_simulated_clock_ladder(ext7_env):
    client, SessionFactory = ext7_env
    _create_user(SessionFactory, "citizen.ext7@janmitra.local", RoleCode.CITIZEN)
    _create_user(SessionFactory, "supervisor.ext7@janmitra.local", RoleCode.STATE_ADMIN)
    _create_user(SessionFactory, "senior.ext7@janmitra.local", RoleCode.DEVELOPER_MAIN_ADMIN)

    ch = _login_citizen(client, "citizen.ext7@janmitra.local")
    d = client.post(
        "/api/v1/grievances/drafts",
        headers=ch,
        json={"submission_mode": "REGISTERED_CITIZEN", "locale": "en", "payload": {}},
    )
    r = client.post(
        "/api/v1/grievances",
        headers={**ch, "Idempotency-Key": "ext7-ladder-case-01"},
        json={
            "draft_id": d.json()["data"]["id"],
            "title": "Unresolved drainage blockage",
            "description": "Drainage overflow continues after temporary patch.",
            "language": "en",
            "category_id": "C008",
            "state_code": "IN-MH",
            "district_code": "IN-MH-NANDED",
            "taluka_code": "IN-MH-NANDED-NANDED",
            "address": "Itwara",
            "landmark": "Near Bridge",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert r.status_code == 201
    ref = r.json()["data"]["public_reference"]

    # Attach 1 evidence photo and backdate original submitted_at
    t0 = datetime(2026, 12, 20, 10, 0, tzinfo=UTC)
    with SessionFactory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
        grv.submitted_at = t0
        db.add(
            EvidenceFile(
                grievance_id=grv.id,
                uploaded_by_type=ActorType.CITIZEN,
                evidence_stage=EvidenceStage.SUBMISSION,
                original_filename="drain.jpg",
                storage_object_key=f"demo/{ref}/drain.jpg",
                mime_detected="image/jpeg",
                file_kind=FileKind.IMAGE,
                size_bytes=1234,
                sha256="a" * 64,
                scan_status=ScanStatus.CLEAN,
                processing_status=ProcessingStatus.READY,
            )
        )
        db.commit()

    # 1. Citizen disputes at T+1d -> REOPENED, DUTY_OFFICER -> SUPERVISOR (+24h)
    t_dispute = t0 + timedelta(days=1)
    d1 = client.post(
        f"/api/v1/grievances/{ref}/ladder/dispute",
        headers=ch,
        json={
            "reason": "Water is still overflowing after officer claimed fix.",
            "trigger_ref": "dispute-001",
            "simulated_now": t_dispute.isoformat(),
        },
    )
    assert d1.status_code == 200, d1.text
    p1 = d1.json()["data"]
    assert p1["case_status"] == "REOPENED"
    assert p1["current_level"] == "SUPERVISOR"
    assert p1["current_owner_name"] == "supervisor.ext7"
    assert p1["evidence_count_preserved"] == 1
    assert p1["total_escalations"] == 1

    # 2. Repeating same dispute trigger => NO-OP (0 duplicates!)
    d1_dup = client.post(
        f"/api/v1/grievances/{ref}/ladder/dispute",
        headers=ch,
        json={
            "reason": "Duplicate click",
            "trigger_ref": "dispute-001",
            "simulated_now": t_dispute.isoformat(),
        },
    )
    assert d1_dup.status_code == 200 and d1_dup.json()["data"]["status"] == "ALREADY_PROCESSED_NO_OP"
    assert d1_dup.json()["data"]["total_escalations"] == 1

    # 3. Simulated clock +25h (miss Supervisor deadline) -> SUPERVISOR -> SENIOR_OFFICER (+12h)
    client.post("/api/v1/auth/logout", headers=ch)
    ah = _login_staff(client, "senior.ext7@janmitra.local")
    t_miss_sup = t_dispute + timedelta(hours=25)
    m1 = client.post(
        f"/api/v1/grievances/{ref}/ladder/tick-clock",
        headers=ah,
        json={"simulated_now": t_miss_sup.isoformat()},
    )
    assert m1.status_code == 200, m1.text
    pm1 = m1.json()["data"]
    assert pm1["current_level"] == "SENIOR_OFFICER"
    assert pm1["current_owner_name"] == "senior.ext7"
    assert pm1["total_escalations"] == 2
    assert len(pm1["previous_deadlines"]) >= 3

    # 4. Repeat same clock tick => no duplicate escalation!
    m1_dup = client.post(
        f"/api/v1/grievances/{ref}/ladder/tick-clock",
        headers=ah,
        json={"simulated_now": t_miss_sup.isoformat()},
    )
    assert m1_dup.status_code == 200 and m1_dup.json()["data"]["processed"] is False
    assert m1_dup.json()["data"]["total_escalations"] == 2

    # 5. Simulated clock +13h (miss Senior Officer deadline) -> HUMAN_INTERVENTION flagged!
    t_miss_sen = t_miss_sup + timedelta(hours=13)
    m2 = client.post(
        f"/api/v1/grievances/{ref}/ladder/tick-clock",
        headers=ah,
        json={"simulated_now": t_miss_sen.isoformat()},
    )
    assert m2.status_code == 200, m2.text
    pm2 = m2.json()["data"]
    assert pm2["current_level"] == "HUMAN_INTERVENTION"
    assert pm2["flagged_human_intervention"] is True
    assert pm2["total_escalations"] == 3
    assert pm2["evidence_count_preserved"] == 1
    assert pm2["original_age_hours"] >= 62.0

    with SessionFactory() as db:
        n_esc = int(
            db.scalar(
                select(func.count(Notification.id)).where(
                    Notification.event_type.like("ESCALATED_TO_%")
                )
            )
            or 0
        )
        assert n_esc == 3
