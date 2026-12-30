"""Phase 13 deterministic E2E scenarios (A, B, C) & cross-role security matrix."""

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
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.ai import DuplicateCandidate
from app.models.governance import DataAccessEvent
from app.models.grievance import Grievance, SlaInstance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"
FAKE_JPG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
FAKE_MP4 = b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom\x00\x00\x00\x08free"
FAKE_PDF = b"%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def p13_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "uploads"))
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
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
    clear_mock_outbox()
    get_settings.cache_clear()


def _mk_user(session_factory, email: str, role_code: RoleCode) -> str:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        u = User(
            display_name=email.split("@")[0],
            email_normalized=email,
            password_hash=hash_password("StaffPass1!"),
            account_status=AccountStatus.ACTIVE,
            email_verified_at=datetime.now(UTC),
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
    assert s2.headers.get("cache-control") == "no-store"
    return {"X-CSRF-Token": s2.json()["data"]["csrf_token"]}


def _login_citizen(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "StaffPass1!", "door": "citizen"},
    )
    assert res.status_code == 200
    return {"X-CSRF-Token": res.json()["data"]["csrf_token"]}


def test_scenario_a_guest_multilingual_full_lifecycle_and_privacy(p13_env) -> None:
    """Scenario A: Guest Marathi complaint + photo/video/PDF -> AI -> Assign -> Resolve -> Track."""
    client, session_factory = p13_env
    worker_id = _mk_user(session_factory, "worker.a@gov.invalid", RoleCode.DISTRICT_MUNICIPAL_ADMIN)
    _mk_user(session_factory, "state.a@gov.invalid", RoleCode.STATE_ADMIN)

    # 1. Guest creates Marathi draft (NO login blockage!)
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "mr",
            "guest_email": "secret.guest@example.com",
            "guest_mobile": "9876500011",
        },
    )
    assert d.status_code == 201
    draft_id = d.json()["data"]["id"]
    g_headers = {"X-Guest-Draft-Token": d.json()["data"]["guest_draft_token"]}

    # Upload photo + video + PDF
    assert (
        client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=g_headers,
            files={"file": ("pipe.jpg", FAKE_JPG, "image/jpeg")},
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=g_headers,
            files={"file": ("leak.mp4", FAKE_MP4, "video/mp4")},
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=g_headers,
            files={"file": ("ward-letter.pdf", FAKE_PDF, "application/pdf")},
        ).status_code
        == 201
    )

    # Submit with 3 declarations
    sub = client.post(
        "/api/v1/grievances",
        headers={**g_headers, "Idempotency-Key": "p13-scen-a-001"},
        json={
            "draft_id": draft_id,
            "title": "पाणीपुरवठा बंद आहे",
            "description": "आमच्या भागात तीन दिवसांपासून पिण्याचे पाणी येत नाही आहे.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert sub.status_code == 201
    ref = sub.json()["data"]["public_reference"]

    # 2. State admin runs 8-node AI pipeline & assigns worker
    s_csrf = _login_staff(client, "state.a@gov.invalid")
    ai_run = client.post(f"/api/v1/agents/grievances/{ref}/run", headers=s_csrf)
    assert ai_run.status_code == 200
    asn = client.post(
        f"/api/v1/grievances/{ref}/assign",
        headers=s_csrf,
        json={
            "assignee_user_id": worker_id,
            "assignment_type": "PRIMARY",
            "reason": "Assign ward water engineer.",
            "expected_version": 1,
        },
    )
    assert asn.status_code == 200
    ver = asn.json()["data"]["version"]

    # 3. Worker moves ASSIGNED -> IN_PROGRESS -> RESOLVED
    w_csrf = _login_staff(client, "worker.a@gov.invalid")
    st1 = client.post(
        f"/api/v1/grievances/{ref}/actions",
        headers=w_csrf,
        json={
            "action": "START_WORK",
            "reason": "Repair crew dispatched.",
            "expected_version": ver,
        },
    )
    assert st1.status_code == 200
    st2 = client.post(
        f"/api/v1/grievances/{ref}/actions",
        headers=w_csrf,
        json={
            "action": "RESOLVE",
            "reason": "Main valve replaced and supply restored.",
            "expected_version": st1.json()["data"]["version"],
        },
    )
    assert st2.status_code == 200
    assert st2.json()["data"]["status"] == "RESOLVED"

    # 4. Public tracking shows RESOLVED with ZERO PII leak + no-store header
    pub = client.get(f"/api/v1/grievances/{ref}/public-status")
    assert pub.status_code == 200
    assert pub.headers.get("cache-control") == "no-store"
    body_text = pub.text.lower()
    assert "secret.guest@example.com" not in body_text
    assert "9876500011" not in body_text
    assert pub.json()["data"]["status"] == "RESOLVED"


def test_scenario_b_sensitive_policy_gate_idor_and_audit(p13_env) -> None:
    """Scenario B: Sensitive C017 -> human review gate -> worker IDOR 403 -> DataAccessEvent."""
    client, session_factory = p13_env
    _mk_user(session_factory, "worker.b@gov.invalid", RoleCode.DISTRICT_MUNICIPAL_ADMIN)
    _mk_user(session_factory, "state.b@gov.invalid", RoleCode.STATE_ADMIN)

    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "guest_email": "victim@example.com",
            "guest_mobile": "9876500022",
        },
    )
    sub = client.post(
        "/api/v1/grievances",
        headers={
            "X-Guest-Draft-Token": d.json()["data"]["guest_draft_token"],
            "Idempotency-Key": "p13-scen-b-001",
        },
        json={
            "draft_id": d.json()["data"]["id"],
            "title": "Urgent personal safety issue",
            "description": "Requesting confidential review and protection.",
            "category_id": "C017",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert sub.status_code == 201
    ref = sub.json()["data"]["public_reference"]

    # Unassigned worker is strictly blocked (403 IDOR guard)
    _login_staff(client, "worker.b@gov.invalid")
    assert client.get(f"/api/v1/officer/grievances/{ref}").status_code == 403

    # State admin views sensitive case -> DataAccessEvent recorded!
    s_csrf = _login_staff(client, "state.b@gov.invalid")
    ai_res = client.post(f"/api/v1/agents/grievances/{ref}/run", headers=s_csrf)
    assert ai_res.status_code == 200
    detail = client.get(f"/api/v1/officer/grievances/{ref}")
    assert detail.status_code == 200
    assert detail.json()["data"]["sensitive"] is True
    assert detail.json()["data"]["identity_hiding"] is True

    with session_factory() as db:
        assert db.scalar(select(DataAccessEvent).limit(1)) is not None


def test_scenario_c_duplicate_cluster_sla_escalation_and_rbac_matrix(p13_env) -> None:
    """Scenario C + Security Matrix: Duplicate preservation, SLA escalation, cross-role 401/403."""
    client, session_factory = p13_env
    _mk_user(session_factory, "cit.c@gov.invalid", RoleCode.CITIZEN)
    _mk_user(session_factory, "local.c@gov.invalid", RoleCode.DISTRICT_MUNICIPAL_ADMIN)
    _mk_user(session_factory, "state.c@gov.invalid", RoleCode.STATE_ADMIN)
    _mk_user(session_factory, "main.c@gov.invalid", RoleCode.DEVELOPER_MAIN_ADMIN)

    # Unauthenticated blocked (401)
    assert client.get("/api/v1/officer/queue").status_code == 401
    assert client.get("/api/v1/admin/state/overview").status_code == 401
    assert client.get("/api/v1/admin/main/overview").status_code == 401

    # Citizen blocked (403) across ALL staff/admin tiers
    _login_citizen(client, "cit.c@gov.invalid")
    assert client.get("/api/v1/officer/queue").status_code == 403
    assert client.get("/api/v1/admin/state/overview").status_code == 403
    assert client.get("/api/v1/admin/main/overview").status_code == 403
    client.cookies.clear()

    # Submit two very similar water complaints (both Grievance IDs preserved!)
    refs = []
    for i in range(2):
        d = client.post(
            "/api/v1/grievances/drafts",
            json={
                "submission_mode": "GUEST",
                "guest_email": f"dup{i}@example.com",
                "guest_mobile": f"987650003{i}",
            },
        )
        sub = client.post(
            "/api/v1/grievances",
            headers={
                "X-Guest-Draft-Token": d.json()["data"]["guest_draft_token"],
                "Idempotency-Key": f"p13-scen-c-{i}",
            },
            json={
                "draft_id": d.json()["data"]["id"],
                "title": "Main water pipeline burst on Station Road Ward 4",
                "description": "Continuous clean water leakage near Station Road Ward 4 bus stop.",
                "category_id": "C001",
                "accuracy_accepted": True,
                "evidence_relevance_accepted": True,
                "consequences_accepted": True,
            },
        )
        assert sub.status_code == 201
        refs.append(sub.json()["data"]["public_reference"])

    # State admin runs AI pipeline on both & triggers overdue SLA escalation
    s_csrf = _login_staff(client, "state.c@gov.invalid")
    for ref in refs:
        assert (
            client.post(f"/api/v1/agents/grievances/{ref}/run", headers=s_csrf).status_code == 200
        )
    assert client.get("/api/v1/admin/main/overview").status_code == 403

    with session_factory() as db:
        assert db.scalar(select(Grievance).where(Grievance.public_reference == refs[0]))
        assert db.scalar(select(Grievance).where(Grievance.public_reference == refs[1]))
        assert db.scalar(select(DuplicateCandidate).limit(1)) is not None
        sla = db.scalar(select(SlaInstance).limit(1))
        assert sla is not None
        sla.resolution_due_at = datetime.now(UTC) - timedelta(days=2)
        db.commit()

    esc_run = client.post("/api/v1/admin/sla/run-escalations", headers=s_csrf)
    assert esc_run.status_code == 200
    esc_list = client.get("/api/v1/admin/state/escalations")
    assert esc_list.status_code == 200
    esc_id = esc_list.json()["data"]["items"][0]["id"]
    assert (
        client.post(
            f"/api/v1/admin/state/escalations/{esc_id}/acknowledge", headers=s_csrf
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/admin/state/escalations/{esc_id}/acknowledge", headers=s_csrf
        ).status_code
        == 409
    )

    # Local admin blocked from state & main
    _login_staff(client, "local.c@gov.invalid")
    assert client.get("/api/v1/admin/state/overview").status_code == 403
    assert client.get("/api/v1/admin/main/overview").status_code == 403

    # Main admin blocked from deleting audit logs
    m_csrf = _login_staff(client, "main.c@gov.invalid")
    assert client.delete("/api/v1/admin/main/audit-logs", headers=m_csrf).status_code == 403
