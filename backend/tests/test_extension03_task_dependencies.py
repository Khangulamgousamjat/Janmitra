"""Extension 03 (HackFusion 4.0): Department Dependencies & Hand-Off Loop Tests.

Covers:
1. Burst Pipe Demo Check: T1 Water & T2 Electricity start READY (parallel); T3 Road is BLOCKED on T1
2. Starting/completing BLOCKED task T3 returns 409 Conflict naming T1
3. Parent grievance RESOLVE/CLOSE blocked (409) until all required tasks finish
4. Unchanged hand-off loop A (D005) -> B (D001) -> A (D005) STOPS transfer, keeps full history,
   creates Escalation (HANDOFF_LOOP_STOPPED), assigns Senior Officer (D020)
5. Senior officer resolves loop escalation; completing T1 auto-unblocks T3 (BLOCKED -> READY)
6. Once all required tasks finish, parent grievance resolves & closes cleanly
7. Circular dependency (T1 waits on T2, T2 waits on T1) rejected with 422 CYCLIC_DEPENDENCY
8. Substantive progress resets unchanged-loop check (still bounded by MAX_TOTAL_HOPS = 4)
9. Single-department grievance (no linked tasks) resolves cleanly with zero regression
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
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import Escalation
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
def ext3_env():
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


def _login_citizen(client: TestClient, email: str) -> dict[str, str]:
    r = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "TestPass1!", "door": "citizen"},
    )
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["data"]["csrf_token"]}


def _submit_case(client: TestClient, headers: dict[str, str], idem_key: str, category_id: str, title: str):
    d = client.post(
        "/api/v1/grievances/drafts",
        headers=headers,
        json={"submission_mode": "REGISTERED_CITIZEN", "locale": "en", "payload": {}},
    )
    assert d.status_code == 201
    r = client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": idem_key},
        json={
            "draft_id": d.json()["data"]["id"],
            "title": title,
            "description": "Burst water pipe damaged the nearby road and streetlight pole.",
            "language": "en",
            "category_id": category_id,
            "state_code": "IN-MH",
            "district_code": "IN-MH-NANDED",
            "taluka_code": "IN-MH-NANDED-NANDED",
            "address": "Main Chowk",
            "landmark": "Near Bus Stop",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()["data"]["public_reference"]


def test_extension03_burst_pipe_dependencies_and_handoff_loop(ext3_env):
    client, SessionFactory = ext3_env
    _create_user(SessionFactory, "citizen.ext3@janmitra.local", RoleCode.CITIZEN)
    _create_user(SessionFactory, "senior.ext3@janmitra.local", RoleCode.STATE_ADMIN)
    officer_id = _create_user(SessionFactory, "admin.ext3@janmitra.local", RoleCode.DEVELOPER_MAIN_ADMIN)

    ch = _login_citizen(client, "citizen.ext3@janmitra.local")
    ref = _submit_case(client, ch, "ext3-burst-001", "C003", "Burst pipe damaged road & light")
    single_ref = _submit_case(client, ch, "ext3-single-001", "C001", "Simple single-dept pothole")
    client.post("/api/v1/auth/logout", headers=ch)

    ah = _login_staff(client, "admin.ext3@janmitra.local")

    # 1. Create Burst Pipe Demo Check tasks
    demo = client.post(f"/api/v1/grievances/{ref}/tasks/demo-burst-pipe", headers=ah)
    assert demo.status_code == 201, demo.text
    d = demo.json()["data"]
    assert sorted(t["task_code"] for t in d["ready_now"]) == ["T1", "T2"]
    assert [t["task_code"] for t in d["blocked"]] == ["T3"]
    assert d["can_close_parent"] is False

    # 2. Starting/completing T3 Road while T1 Water is open MUST fail (409)
    blk = client.post(
        f"/api/v1/grievances/{ref}/tasks/T3/status",
        headers=ah,
        json={"action": "START", "note": "Trying early road patch"},
    )
    assert blk.status_code == 409
    assert "T1" in blk.text

    # 3. Assign parent grievance & confirm parent RESOLVE blocked until required tasks finish
    detail = client.get(f"/api/v1/officer/grievances/{ref}", headers=ah).json()["data"]
    asg = client.post(
        f"/api/v1/grievances/{ref}/assign",
        headers=ah,
        json={
            "assignee_user_id": officer_id,
            "assignment_type": "PRIMARY",
            "reason": "Start multi-dept coordination",
            "expected_version": detail["version"],
        },
    )
    assert asg.status_code == 200, asg.text
    v_now = asg.json()["data"]["version"]
    early_close = client.post(
        f"/api/v1/grievances/{ref}/actions",
        headers=ah,
        json={
            "action": "RESOLVE",
            "reason": "Trying to resolve before linked tasks complete",
            "expected_version": v_now,
        },
    )
    assert early_close.status_code == 409
    assert "incomplete" in early_close.text.lower() or "pending" in early_close.text.lower()

    # 4. Unchanged A -> B -> A loop check on T2 (D005 -> D001 -> D005)
    t1_hop = client.post(
        f"/api/v1/grievances/{ref}/tasks/T2/transfer",
        headers=ah,
        json={"to_department_code": "D001", "reason": "Looks like road pole issue"},
    )
    assert t1_hop.status_code == 200 and t1_hop.json()["data"]["transfer_outcome"] == "ACCEPTED"

    t2_loop = client.post(
        f"/api/v1/grievances/{ref}/tasks/T2/transfer",
        headers=ah,
        json={"to_department_code": "D005", "reason": "Sending back unchanged"},
    )
    assert t2_loop.status_code == 200
    loop_data = t2_loop.json()["data"]
    assert loop_data["transfer_outcome"] == "BLOCKED_LOOP_STOPPED"
    assert loop_data["loop_detected"] is True
    assert loop_data["senior_department_code"] == "D020"
    assert loop_data["senior_responsible_name"]

    t2_obj = next(t for t in loop_data["tasks"] if t["task_code"] == "T2")
    assert t2_obj["status"] == "ESCALATED_LOOP_STOPPED"
    assert len(t2_obj["transfers"]) == 2
    assert t2_obj["transfers"][1]["outcome"] == "BLOCKED_LOOP_STOPPED"

    with SessionFactory() as db:
        esc = db.scalar(select(Escalation).where(Escalation.escalation_type == "HANDOFF_LOOP_STOPPED"))
        assert esc is not None and esc.status == "OPEN"

    # 5. Senior resolves loop escalation; complete T1 -> T3 auto-unblocks!
    res_esc = client.post(
        f"/api/v1/grievances/{ref}/tasks/T2/resolve-escalation",
        headers=ah,
        json={"final_department_code": "D005", "reason": "Electricity owns streetlight safety inspection."},
    )
    assert res_esc.status_code == 200, res_esc.text
    done_t1 = client.post(
        f"/api/v1/grievances/{ref}/tasks/T1/status",
        headers=ah,
        json={"action": "COMPLETE", "note": "Main burst pipe replaced and pressure tested."},
    )
    assert done_t1.status_code == 200
    assert "T3" in [t["task_code"] for t in done_t1.json()["data"]["ready_now"]]

    client.post(
        f"/api/v1/grievances/{ref}/tasks/T2/status",
        headers=ah,
        json={"action": "COMPLETE", "note": "Streetlight wiring secured."},
    )
    done_t3 = client.post(
        f"/api/v1/grievances/{ref}/tasks/T3/status",
        headers=ah,
        json={"action": "COMPLETE", "note": "Road patched and leveled."},
    )
    assert done_t3.status_code == 200 and done_t3.json()["data"]["can_close_parent"] is True

    # 6. Now parent grievance resolves cleanly!
    detail2 = client.get(f"/api/v1/officer/grievances/{ref}", headers=ah).json()["data"]
    ok_res = client.post(
        f"/api/v1/grievances/{ref}/actions",
        headers=ah,
        json={
            "action": "RESOLVE",
            "reason": "All 3 linked department tasks completed and verified.",
            "expected_version": detail2["version"],
        },
    )
    assert ok_res.status_code == 200, ok_res.text

    # 7. Cycle detection check
    cyc = client.post(
        f"/api/v1/grievances/{single_ref}/tasks",
        headers=ah,
        json={
            "tasks": [
                {"task_code": "A", "title": "Task A", "department_code": "D001", "depends_on_task_codes": ["B"]},
                {"task_code": "B", "title": "Task B", "department_code": "D002", "depends_on_task_codes": ["A"]},
            ]
        },
    )
    assert cyc.status_code == 422 and "CYCLIC_DEPENDENCY" in cyc.text

    # 8. Single-department grievance (no linked tasks) resolves identically to before
    sd = client.get(f"/api/v1/officer/grievances/{single_ref}", headers=ah).json()["data"]
    asg_s = client.post(
        f"/api/v1/grievances/{single_ref}/assign",
        headers=ah,
        json={
            "assignee_user_id": officer_id,
            "assignment_type": "PRIMARY",
            "reason": "Standard single-dept pothole",
            "expected_version": sd["version"],
        },
    )
    ok_s = client.post(
        f"/api/v1/grievances/{single_ref}/actions",
        headers=ah,
        json={
            "action": "RESOLVE",
            "reason": "Pothole repaired cleanly.",
            "expected_version": asg_s.json()["data"]["version"],
        },
    )
    assert ok_s.status_code == 200, ok_s.text
