"""Tests for Parts D & E: Hinglish chat API, auto-reopen dispute, webhooks, queue & map."""

import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.agents.pipeline import execute_eight_node_pipeline
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import Escalation, WorkOrder
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"

# Minimal valid 1x1 PNG header + body for magic-byte upload tests
_VALID_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc\xf8\xcf\xc0"
    b"\x00\x00\x03\x01\x01\x00\x18\xdd\x8d\xb0\x00\x00\x00\x00IEND\xaeB`\x82"
)


@pytest.fixture()
def de_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "private_uploads"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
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


def _seed_account(session_factory, email: str, password: str, role_code: RoleCode) -> str:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        assert role is not None
        u = User(
            display_name=f"User {role_code.value}",
            email_normalized=email,
            password_hash=hash_password(password),
            email_verified_at=None,
            account_status=AccountStatus.ACTIVE,
            preferred_language="en",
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


def _login_staff(client: TestClient, email: str, password: str) -> str:
    clear_mock_outbox()
    client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": password, "door": "staff"},
    )
    sent = [m for m in get_mock_outbox() if m.to_email == email]
    otp = re.search(r"\b(\d{6})\b", sent[-1].body_text).group(1)  # type: ignore[union-attr]
    res = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )
    assert res.status_code == 200
    return res.json()["data"]["csrf_token"]


def _login_citizen(client: TestClient, email: str, password: str) -> str:
    res = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": password, "door": "citizen"},
    )
    assert res.status_code == 200
    return res.json()["data"]["csrf_token"]


def test_hinglish_chat_structure_and_missing_prompts(de_env) -> None:
    client, _ = de_env
    res = client.post(
        "/api/v1/intake/structure",
        json={
            "raw_text": "Mere ward 5 Bhokar mein 3 din se paani nahi aa raha",
            "language": "hinglish",
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["detected_language"] == "hinglish"
    assert data["extracted_location"]["taluka_name"] == "Bhokar"
    assert "water" in (data["suggested_category_name"] or "").lower()
    assert any("proof" in p.lower() or "photo" in p.lower() for p in data["follow_up_questions"])


def test_dispute_auto_reopen_webhooks_before_after_queue_and_hotspot_map(de_env) -> None:
    client, session_factory = de_env

    owner_email = "owner.de@example.com"
    other_email = "other.de@example.com"
    admin_email = "admin.de@gov.invalid"
    _seed_account(session_factory, owner_email, "CitizenPass1!", RoleCode.CITIZEN)
    _seed_account(session_factory, other_email, "CitizenPass1!", RoleCode.CITIZEN)
    admin_id = _seed_account(
        session_factory, admin_email, "StrongPass1!", RoleCode.DEVELOPER_MAIN_ADMIN
    )

    # 1. Citizen logs in and submits grievance
    cit_csrf = _login_citizen(client, owner_email, "CitizenPass1!")
    d = client.post(
        "/api/v1/grievances/drafts",
        headers={"X-CSRF-Token": cit_csrf},
        json={"submission_mode": "REGISTERED_CITIZEN", "locale": "en", "payload": {}},
    )
    sub = client.post(
        "/api/v1/grievances",
        headers={"X-CSRF-Token": cit_csrf, "Idempotency-Key": "idem-de-1"},
        json={
            "draft_id": d.json()["data"]["id"],
            "title": "Urgent water leak near school",
            "description": "Main pipeline broken posing danger in Bhokar ward 5.",
            "language": "en",
            "category_id": "C001",
            "taluka_code": "IN-MH-NANDED-BHOKAR",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert sub.status_code == 201
    pub_ref = sub.json()["data"]["public_reference"]

    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == pub_ref))
        assert grv is not None
        execute_eight_node_pipeline(db, grv=grv, correlation_id="cid-de-ai")
        cur_version = grv.version

    # 2. Officer logs in, inspects enriched queue & GIS hotspot map
    staff_csrf = _login_staff(client, admin_email, "StrongPass1!")
    q_res = client.get("/api/v1/officer/queue")
    assert q_res.status_code == 200
    row = next(it for it in q_res.json()["data"]["items"] if it["public_reference"] == pub_ref)
    assert row["ai_summary"]
    assert row["sentiment"] == "URGENT_DISTRESSED"
    assert row["ai_confidence"] is not None
    assert row["policy_gate_reason"]

    map_res = client.get("/api/v1/officer/map-summary")
    assert map_res.status_code == 200
    map_items = map_res.json()["data"]["items"]
    assert len(map_items) >= 16
    bhokar = next(m for m in map_items if m["area_name"].lower() == "bhokar")
    assert bhokar["grievance_count"] >= 1
    assert bhokar["lat"] is not None

    # 3. Officer uploads BEFORE & AFTER verification photos
    up_before = client.post(
        f"/api/v1/officer/grievances/{pub_ref}/resolution-evidence?stage=RESOLUTION_BEFORE",
        headers={"X-CSRF-Token": staff_csrf},
        files={"file": ("before.png", _VALID_PNG, "image/png")},
    )
    assert up_before.status_code == 201
    before_id = up_before.json()["data"]["id"]

    up_after = client.post(
        f"/api/v1/officer/grievances/{pub_ref}/resolution-evidence?stage=RESOLUTION_AFTER",
        headers={"X-CSRF-Token": staff_csrf},
        files={"file": ("after.png", _VALID_PNG, "image/png")},
    )
    assert up_after.status_code == 201

    # 4. Officer manually assigns -> fires WorkOrder webhook
    det_res = client.get(f"/api/v1/officer/grievances/{pub_ref}")
    cur_version = det_res.json()["data"]["version"]
    asn_res = client.post(
        f"/api/v1/grievances/{pub_ref}/assign",
        headers={"X-CSRF-Token": staff_csrf, "Idempotency-Key": "idem-de-assign"},
        json={
            "assignee_user_id": admin_id,
            "assignment_type": "PRIMARY",
            "reason": "Assigning field check team.",
            "expected_version": cur_version,
        },
    )
    assert asn_res.status_code == 200
    cur_version = asn_res.json()["data"]["version"]
    assert asn_res.json()["data"]["work_order"]["external_reference"]

    # 5. Officer resolves -> fires WorkOrder webhook
    res_act = client.post(
        f"/api/v1/grievances/{pub_ref}/actions",
        headers={"X-CSRF-Token": staff_csrf, "Idempotency-Key": "idem-de-resolve"},
        json={
            "action": "RESOLVE",
            "reason": "Replaced leaking valve and tested supply.",
            "expected_version": cur_version,
            "require_verification": False,
        },
    )
    assert res_act.status_code == 200
    assert res_act.json()["data"]["status"] == "RESOLVED"

    # 6. Owning citizen sees Before/After photos, downloads PNG, then disputes -> AUTO-REOPEN!
    cit_csrf = _login_citizen(client, owner_email, "CitizenPass1!")
    cdet = client.get(f"/api/v1/grievances/{pub_ref}")
    assert cdet.status_code == 200
    cd = cdet.json()["data"]
    assert cd["can_confirm_or_dispute"] is True
    assert len(cd["before_after_evidence"]["before"]) == 1
    assert len(cd["before_after_evidence"]["after"]) == 1

    img_res = client.get(f"/api/v1/grievances/{pub_ref}/evidence/{before_id}/content")
    assert img_res.status_code == 200
    assert img_res.headers["content-type"].startswith("image/png")

    disp = client.post(
        f"/api/v1/grievances/{pub_ref}/disputes",
        headers={"X-CSRF-Token": cit_csrf},
        json={"reason_text": "Water is still leaking near the school gate."},
    )
    assert disp.status_code == 200
    assert disp.json()["data"]["reopened"] is True
    assert disp.json()["data"]["grievance_status"] == "REOPENED"

    with session_factory() as db:
        grv_check = db.scalar(select(Grievance).where(Grievance.public_reference == pub_ref))
        assert grv_check is not None
        escs = db.scalars(select(Escalation).where(Escalation.grievance_id == grv_check.id)).all()
        assert any(e.escalation_type == "CITIZEN_DISPUTE_REOPEN" for e in escs)
        wos = db.scalars(select(WorkOrder).where(WorkOrder.grievance_id == grv_check.id)).all()
        assert len(wos) >= 3  # assign + resolve + dispute_reopened

    # Unrelated citizen MUST receive 403 on private Before/After photo!
    _login_citizen(client, other_email, "CitizenPass1!")
    forb = client.get(f"/api/v1/grievances/{pub_ref}/evidence/{before_id}/content")
    assert forb.status_code == 403
