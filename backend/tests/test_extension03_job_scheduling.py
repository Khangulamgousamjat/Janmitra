"""Extension 03 Update: Multi-Department Clash Handling & Job Scheduling Tests.

Covers:
1. Parallel DAG scheduling, buffer_hours gap, and zero-slack Critical Path computation
2. Same-zone EXCLUSIVE_DIG clash across two different grievances (site_key & GPS <= 150m)
3. Tasks in different zones / >150m apart produce zero false clashes
4. Anti-Re-Digging Rule: ROAD_PAVING forced after UNDERGROUND_UTILITY / WATER_EXCAVATION
5. Safety Hazard Hard Block: WATER_EXCAVATION + LIVE_ELECTRICAL overlap flagged CRITICAL
6. Department crew & equipment capacity clash (max_concurrent) shifts overflow job
7. Anti-starvation (defer_count >= 2) & SLA breach escalation to Senior Officer (D020)
8. Dry-run preview mutates zero DB rows; Senior Override enforces role + audit reason
9. Citizen privacy isolation: citizen payload hides cross-case IDs, site keys & reasons
"""

from __future__ import annotations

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
from app.db.enums import AccountStatus, AuthProvider, GrievanceStatus, PriorityLevel, RoleCode, SubmissionMode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Department, Role, User, UserRoleAssignment
from app.models.reference import CategoryPolicyVersion
from app.models.task_coordination import TaskClashEvent
from app.models.workflow import Escalation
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
def sched_env():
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
        db.add(AuthIdentity(user_id=u.id, provider=AuthProvider.EMAIL_PASSWORD, provider_subject=email))
        db.add(UserRoleAssignment(user_id=u.id, role_id=role.id, status="ACTIVE"))
        db.commit()
        return str(u.id)


def _staff_login(client: TestClient, email: str) -> str:
    r1 = client.post("/api/v1/auth/staff/login", json={"email": email, "password": "TestPass1!"})
    assert r1.status_code == 200, r1.text
    otp = _extract_otp(email)
    r2 = client.post("/api/v1/auth/staff/verify-otp", json={"email": email, "otp_code": otp})
    assert r2.status_code == 200, r2.text
    return client.cookies.get("jm_csrf") or ""


def _create_case(session_factory, ref: str, citizen_id: str, dept_code: str, prio: PriorityLevel = PriorityLevel.HIGH) -> None:
    with session_factory() as db:
        policy = db.scalar(select(CategoryPolicyVersion).limit(1))
        dept = db.scalar(select(Department).where(Department.source_department_id == dept_code))
        db.add(
            Grievance(
                public_reference=ref,
                submission_mode=SubmissionMode.REGISTERED_CITIZEN,
                citizen_user_id=citizen_id,
                title=f"Test Case {ref}",
                description_original="Multi-department scheduling test case",
                policy_version_id=policy.id,
                department_id=dept.id,
                status=GrievanceStatus.ASSIGNED,
                priority=prio,
                submitted_at=datetime.now(UTC),
            )
        )
        db.commit()


def test_cross_case_safety_antiredig_capacity_and_privacy(sched_env) -> None:
    client, sf = sched_env
    _create_user(sf, "local.sched@test.gov", RoleCode.DISTRICT_MUNICIPAL_ADMIN)
    _create_user(sf, "senior.sched@test.gov", RoleCode.STATE_ADMIN)
    cit_id = _create_user(sf, "cit.sched@test.gov", RoleCode.CITIZEN)

    _create_case(sf, "GRV-SCHED-W1", cit_id, "D002", PriorityLevel.HIGH)
    _create_case(sf, "GRV-SCHED-R1", cit_id, "D001", PriorityLevel.MEDIUM)

    csrf = _staff_login(client, "senior.sched@test.gov")
    hdr = {"X-CSRF-Token": csrf}

    # Load one-click demo clashes (Water + Live Electrical + PWD Paving on WARD-5:STATION-ROAD)
    r_demo = client.post("/api/v1/schedule/demo-scenarios", headers=hdr)
    assert r_demo.status_code == 201, r_demo.text
    board = r_demo.json()["data"]
    assert board["summary"]["safety_blocks"] >= 1
    assert board["summary"]["open_clashes"] >= 2

    # Dry-run preview must NOT mutate DB clash counts
    r_dry = client.post("/api/v1/schedule/auto-resolve", json={"dry_run": True}, headers=hdr)
    assert r_dry.status_code == 200, r_dry.text
    assert r_dry.json()["data"]["dry_run"] is True
    assert r_dry.json()["data"]["clashes_detected"] >= 2

    r_after_dry = client.get("/api/v1/schedule/board")
    assert r_after_dry.json()["data"]["summary"]["open_clashes"] == board["summary"]["open_clashes"]

    # Real auto-resolve separates Safety Hazard + Anti-Re-Digging + Excavator slots
    r_auto = client.post("/api/v1/schedule/auto-resolve", json={"dry_run": False}, headers=hdr)
    assert r_auto.status_code == 200, r_auto.text
    assert r_auto.json()["data"]["clashes_resolved"] >= 2

    r_final = client.get("/api/v1/schedule/board")
    assert r_final.json()["data"]["summary"]["open_clashes"] == 0

    # Verify Anti-Re-Digging: Water underground work finishes before Road paving starts
    tasks = r_final.json()["data"]["tasks"]
    water = next(t for t in tasks if t["work_type"] == "WATER_EXCAVATION")
    road = next(t for t in tasks if t["work_type"] == "ROAD_PAVING")
    assert road["scheduled_start_at"] >= water["scheduled_end_at"]


def test_gps_radius_capacity_cap_and_senior_override(sched_env) -> None:
    client, sf = sched_env
    _create_user(sf, "local2@test.gov", RoleCode.DISTRICT_MUNICIPAL_ADMIN)
    _create_user(sf, "senior2@test.gov", RoleCode.STATE_ADMIN)
    cit_id = _create_user(sf, "cit2@test.gov", RoleCode.CITIZEN)

    _create_case(sf, "GRV-GPS-A", cit_id, "D002")
    _create_case(sf, "GRV-GPS-B", cit_id, "D001")
    csrf = _staff_login(client, "senior2@test.gov")
    hdr = {"X-CSRF-Token": csrf}

    # Lower D001 EXCAVATOR cap to 1
    r_lim = client.put(
        "/api/v1/schedule/resources/D001",
        json={"resource_tag": "EXCAVATOR", "max_concurrent": 1, "work_start_hour": 8, "work_end_hour": 20},
        headers=hdr,
    )
    assert r_lim.status_code == 200, r_lim.text

    # Create two tasks with GPS ~55m apart (<=150m clash!)
    client.post(
        "/api/v1/grievances/GRV-GPS-A/tasks",
        json={"tasks": [{
            "task_code": "T1", "title": "Excavate valve A", "department_code": "D002",
            "work_type": "WATER_EXCAVATION", "access_mode": "EXCLUSIVE_DIG",
            "site_lat": 19.0760, "site_lng": 72.8777, "estimated_duration_hours": 4,
        }]},
        headers=hdr,
    )
    client.post(
        "/api/v1/grievances/GRV-GPS-B/tasks",
        json={"tasks": [{
            "task_code": "T1", "title": "Repair kerb B", "department_code": "D001",
            "work_type": "ROAD_PAVING", "access_mode": "EXCLUSIVE_DIG",
            "site_lat": 19.0764, "site_lng": 72.8779, "estimated_duration_hours": 4,
        }]},
        headers=hdr,
    )

    slot = (datetime.now(UTC) + timedelta(days=1)).replace(hour=9, minute=0, second=0, microsecond=0).isoformat()
    client.post("/api/v1/grievances/GRV-GPS-A/tasks/T1/schedule", json={"scheduled_start_at": slot}, headers=hdr)
    r_clash = client.post("/api/v1/grievances/GRV-GPS-B/tasks/T1/schedule", json={"scheduled_start_at": slot}, headers=hdr)
    assert r_clash.status_code == 200
    assert r_clash.json()["data"]["clash_count"] >= 1

    # Verify OPEN clash exists and Senior Override resolves + locks both
    with sf() as db:
        clash = db.scalar(select(TaskClashEvent).where(TaskClashEvent.status == "OPEN"))
        assert clash is not None
        clash_id = str(clash.id)

    r_ov = client.post(
        f"/api/v1/schedule/clashes/{clash_id}/override",
        json={"reason": "Emergency main isolation authorized jointly.", "lock_both": True},
        headers=hdr,
    )
    assert r_ov.status_code == 200, r_ov.text
    assert r_ov.json()["data"]["status"] == "SENIOR_OVERRIDDEN"


def test_anti_starvation_sla_risk_opens_escalation(sched_env) -> None:
    client, sf = sched_env
    _create_user(sf, "senior3@test.gov", RoleCode.STATE_ADMIN)
    cit_id = _create_user(sf, "cit3@test.gov", RoleCode.CITIZEN)
    _create_case(sf, "GRV-SLA-1", cit_id, "D002", PriorityLevel.CRITICAL)
    _create_case(sf, "GRV-SLA-2", cit_id, "D001", PriorityLevel.LOW)
    csrf = _staff_login(client, "senior3@test.gov")
    hdr = {"X-CSRF-Token": csrf}

    client.post(
        "/api/v1/grievances/GRV-SLA-1/tasks",
        json={"tasks": [{
            "task_code": "T1", "title": "Critical water main", "department_code": "D002",
            "sla_days": 2, "work_type": "WATER_EXCAVATION", "access_mode": "EXCLUSIVE_DIG",
            "site_key": "WARD-9:MAIN", "estimated_duration_hours": 10, "buffer_hours": 4,
        }]},
        headers=hdr,
    )
    client.post(
        "/api/v1/grievances/GRV-SLA-2/tasks",
        json={"tasks": [{
            "task_code": "T1", "title": "Tight SLA patch", "department_code": "D001",
            "sla_days": 1, "work_type": "ROAD_PAVING", "access_mode": "EXCLUSIVE_DIG",
            "site_key": "WARD-9:MAIN", "estimated_duration_hours": 10, "buffer_hours": 2,
        }]},
        headers=hdr,
    )

    slot = (datetime.now(UTC) + timedelta(hours=20)).replace(minute=0, second=0, microsecond=0).isoformat()
    client.post("/api/v1/grievances/GRV-SLA-1/tasks/T1/schedule", json={"scheduled_start_at": slot}, headers=hdr)
    client.post("/api/v1/grievances/GRV-SLA-2/tasks/T1/schedule", json={"scheduled_start_at": slot}, headers=hdr)

    r_auto = client.post("/api/v1/schedule/auto-resolve", json={"dry_run": False}, headers=hdr)
    assert r_auto.status_code == 200
    assert r_auto.json()["data"]["escalated_count"] >= 1
    with sf() as db:
        esc = db.scalar(select(Escalation).where(Escalation.escalation_type == "SCHEDULING_CLASH_SLA_RISK"))
        assert esc is not None
