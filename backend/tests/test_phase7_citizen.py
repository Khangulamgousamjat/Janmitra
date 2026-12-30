import re
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.db.base import Base
from app.db.enums import GrievanceStatus
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance, GrievanceRevision, SlaInstance
from app.models.identity import User
from app.models.workflow import ClarificationRequest
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def citizen_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "p7_uploads"))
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
    yield TestClient(app), TestingSession, monkeypatch
    get_settings.cache_clear()
    clear_mock_outbox()


def _register_and_login(client: TestClient, email: str, mobile: str, name: str) -> dict[str, str]:
    client.post(
        "/api/v1/auth/register",
        json={
            "display_name": name,
            "email": email,
            "mobile": mobile,
            "password": "CitizenPassword1!",
            "confirm_password": "CitizenPassword1!",
        },
    )
    client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "SIGNUP", "otp": _extract_otp(email)},
    )
    login = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "CitizenPassword1!", "door": "citizen"},
    )
    return {"X-CSRF-Token": login.json()["data"]["csrf_token"]}


def test_public_tracking_hides_all_pii_and_accepts_spaced_lowercase_id(citizen_env) -> None:
    client, _, _ = citizen_env
    draft = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "guest_email": "secret.guest@example.com",
            "guest_mobile": "9876543210",
        },
    )
    d_id = draft.json()["data"]["id"]
    g_hdr = {"X-Guest-Draft-Token": draft.json()["data"]["guest_draft_token"]}

    sub = client.post(
        "/api/v1/grievances",
        headers={**g_hdr, "Idempotency-Key": "idem-p7-pub-01"},
        json={
            "draft_id": d_id,
            "title": "Water pipe burst",
            "description": "Large pipe burst outside flat 204 causing road flooding.",
            "category_id": "C001",
            "address": "Flat 204 Secret Street",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    ref = sub.json()["data"]["public_reference"]

    # Lowercase + extra spaces sanitized cleanly
    noisy_ref = f"  {ref.lower()[:4]} {ref.lower()[4:]}  "
    pub = client.get(f"/api/v1/grievances/{noisy_ref}/public-status")
    assert pub.status_code == 200
    raw = pub.text.lower()
    # HARD PRIVACY GUARANTEE: ZERO PII / contact / address leak!
    assert "secret.guest@example.com" not in raw
    assert "9876543210" not in raw
    assert "flat 204" not in raw
    assert pub.json()["data"]["public_reference"] == ref
    assert len(pub.json()["data"]["timeline"]) == 1


def test_citizen_dashboard_30min_edit_lock_409_withdraw_export_and_link_guest(
    citizen_env,
) -> None:
    client, session_factory, monkeypatch = citizen_env

    # First create a Guest grievance with same email that Citizen will later verify & link
    g_draft = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "guest_email": "meera@example.com",
            "guest_mobile": "9811223344",
        },
    )
    g_ref = client.post(
        "/api/v1/grievances",
        headers={
            "X-Guest-Draft-Token": g_draft.json()["data"]["guest_draft_token"],
            "Idempotency-Key": "idem-p7-guest-link",
        },
        json={
            "draft_id": g_draft.json()["data"]["id"],
            "title": "Old guest issue",
            "description": "Submitted before creating a registered citizen account.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    ).json()["data"]["public_reference"]

    csrf = _register_and_login(client, "meera@example.com", "9811223344", "Meera Deshmukh")

    # Link prior Guest grievance to verified Citizen account
    link_res = client.post(
        "/api/v1/grievances/link-guest",
        headers=csrf,
        json={"public_reference": g_ref},
    )
    assert link_res.status_code == 200
    assert link_res.json()["data"]["linked"] is True

    # Create Citizen grievance (30-min edit/withdraw window active)
    c_draft = client.post(
        "/api/v1/grievances/drafts",
        headers=csrf,
        json={"submission_mode": "REGISTERED_CITIZEN", "locale": "en"},
    )
    c_ref = client.post(
        "/api/v1/grievances",
        headers={**csrf, "Idempotency-Key": "idem-p7-cit-01"},
        json={
            "draft_id": c_draft.json()["data"]["id"],
            "title": "Initial streetlight issue",
            "description": "Streetlights near the park have been off for three nights.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    ).json()["data"]["public_reference"]

    # Edit within 30 min succeeds + records revision
    edited = client.patch(
        f"/api/v1/grievances/{c_ref}",
        headers=csrf,
        json={"title": "Updated streetlight issue", "expected_version": 1},
    )
    assert edited.status_code == 200
    assert edited.json()["data"]["version"] == 2

    # Stale expected_version returns 409 CONFLICT
    stale = client.patch(
        f"/api/v1/grievances/{c_ref}",
        headers=csrf,
        json={"title": "Stale edit", "expected_version": 1},
    )
    assert stale.status_code == 409

    with session_factory() as db:
        assert len(db.scalars(select(GrievanceRevision)).all()) == 1

    # Export combined report excludes evidence & internal notes
    exp = client.post(
        "/api/v1/grievances/exports",
        headers=csrf,
        json={"public_references": [c_ref, g_ref]},
    )
    assert exp.status_code == 200
    assert exp.json()["data"]["count"] == 2

    # Officer-initiated clarification reply NEVER pauses/modifies SLA!
    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == c_ref))
        owner = db.scalar(select(User).where(User.email_normalized == "meera@example.com"))
        sla_before = db.scalar(
            select(SlaInstance).where(SlaInstance.grievance_id == grv.id)
        ).resolution_due_at
        clar = ClarificationRequest(
            grievance_id=grv.id,
            requested_by=owner.id,
            question="Please share nearest pole number.",
        )
        db.add(clar)
        db.commit()
        clar_id = str(clar.id)

    reply = client.post(
        f"/api/v1/clarifications/{clar_id}/response",
        headers=csrf,
        json={"response_text": "Pole number MH-44 near main gate.", "language": "en"},
    )
    assert reply.status_code == 200
    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == c_ref))
        sla_after = db.scalar(
            select(SlaInstance).where(SlaInstance.grievance_id == grv.id)
        ).resolution_due_at
        assert sla_after == sla_before

    # Withdraw within 30 min closes cleanly without deleting record
    wd = client.post(
        f"/api/v1/grievances/{c_ref}/withdraw",
        headers=csrf,
        json={"reason": "Issue resolved locally."},
    )
    assert wd.status_code == 200
    assert wd.json()["data"]["status"] == "CLOSED"

    # Feedback allowed on CLOSED grievance (1..5 stars, once only)
    fb = client.post(
        f"/api/v1/grievances/{c_ref}/feedback",
        headers=csrf,
        json={"rating": 5, "comment": "Quick support!"},
    )
    assert fb.status_code == 200
    assert (
        client.post(
            f"/api/v1/grievances/{c_ref}/feedback",
            headers=csrf,
            json={"rating": 4},
        ).status_code
        == 409
    )

    # Demo dispute allowed in hackfusion_demo, BLOCKED in production profile!
    assert (
        client.post(
            f"/api/v1/grievances/{c_ref}/disputes",
            headers=csrf,
            json={"reason_text": "Re-checking closure details."},
        ).status_code
        == 200
    )
    monkeypatch.setenv("APP_PROFILE", "production")
    get_settings.cache_clear()
    assert (
        client.post(
            f"/api/v1/grievances/{c_ref}/disputes",
            headers=csrf,
            json={"reason_text": "Should be blocked in production."},
        ).status_code
        == 403
    )

    # Expired 30-min edit window rejected with 403
    with session_factory() as db:
        g2 = db.scalar(select(Grievance).where(Grievance.public_reference == g_ref))
        g2.status = GrievanceStatus.SUBMITTED
        g2.edit_window_expires_at = datetime.now(UTC) - timedelta(minutes=1)
        db.commit()
    assert (
        client.patch(
            f"/api/v1/grievances/{g_ref}",
            headers=csrf,
            json={"title": "Too late edit", "expected_version": 1},
        ).status_code
        == 403
    )
