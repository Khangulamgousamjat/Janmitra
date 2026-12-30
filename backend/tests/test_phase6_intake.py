from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.db.base import Base
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Declaration, Grievance, SlaInstance
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"

# Minimal valid magic-byte payloads
FAKE_JPG = b"\xff\xd8\xff\xe0\x00\x10JFIF" + b"\x00" * 32
FAKE_PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
FAKE_MP4 = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 32
FAKE_PDF = b"%PDF-1.4\n%test\n" + b"0" * 32
FAKE_EXE_AS_JPG = b"MZ\x90\x00renamed-executable"
EICAR_PDF = b"%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*"


@pytest.fixture()
def intake_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "private_uploads"))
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


def test_public_jurisdictions_and_transcribe_fallback(intake_client) -> None:
    client, _ = intake_client
    j_res = client.get("/api/v1/public/jurisdictions")
    assert j_res.status_code == 200
    assert j_res.json()["data"]["total"] >= 18

    tr = client.post("/api/v1/intake/transcribe")
    if get_settings().openai_api_key:
        assert tr.status_code == 422
    else:
        assert tr.status_code == 503
        assert "type your complaint" in tr.json()["message"].lower()


def test_guest_uploads_full_10_3_3_evidence_without_login_and_submits_idempotently(
    intake_client,
) -> None:
    client, session_factory = intake_client

    # Guest creates draft with mobile+email — ZERO login/OTP required!
    d_res = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "mr",
            "guest_email": "guest@example.com",
            "guest_mobile": "9876543210",
            "payload": {
                "title": "No water supply for 3 days",
                "description": "Our entire lane has no drinking water supply since Monday morning.",
            },
        },
    )
    assert d_res.status_code == 201
    draft_id = d_res.json()["data"]["id"]
    token = d_res.json()["data"]["guest_draft_token"]
    headers = {"X-Guest-Draft-Token": token}

    # IDOR guard: missing/wrong guest token cannot read draft
    assert client.get(f"/api/v1/grievances/drafts/{draft_id}").status_code == 403

    # Upload 10 images (allowed), 11th rejected!
    for i in range(10):
        up = client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=headers,
            files={"file": (f"photo{i}.jpg", FAKE_JPG, "image/jpeg")},
        )
        assert up.status_code == 201
        assert up.json()["data"]["scan_status"] == "CLEAN"

    up_11 = client.post(
        f"/api/v1/grievances/drafts/{draft_id}/uploads",
        headers=headers,
        files={"file": ("photo10.png", FAKE_PNG, "image/png")},
    )
    assert up_11.status_code == 422

    # Upload 3 MP4 videos (allowed), 4th rejected!
    for i in range(3):
        up = client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=headers,
            files={"file": (f"vid{i}.mp4", FAKE_MP4, "video/mp4")},
        )
        assert up.status_code == 201
    assert (
        client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=headers,
            files={"file": ("vid3.mp4", FAKE_MP4, "video/mp4")},
        ).status_code
        == 422
    )

    # Upload 3 PDFs (allowed), 4th rejected!
    for i in range(3):
        up = client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=headers,
            files={"file": (f"doc{i}.pdf", FAKE_PDF, "application/pdf")},
        )
        assert up.status_code == 201
    assert (
        client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=headers,
            files={"file": ("doc3.pdf", FAKE_PDF, "application/pdf")},
        ).status_code
        == 422
    )

    # Fake executable renamed to .jpg rejected via magic-byte check!
    assert (
        client.post(
            f"/api/v1/grievances/drafts/{draft_id}/uploads",
            headers=headers,
            files={"file": ("virus.jpg", FAKE_EXE_AS_JPG, "image/jpeg")},
        ).status_code
        == 415
    )

    # Advisory analysis NEVER includes duplicate hints/warnings (PRD v6.0!)
    analysis = client.post(f"/api/v1/grievances/drafts/{draft_id}/analyse", headers=headers)
    assert analysis.status_code == 200
    assert "duplicate" not in analysis.text.lower()

    payload = {
        "draft_id": draft_id,
        "title": "No water supply for 3 days",
        "description": "Our entire lane has no drinking water supply since Monday morning.",
        "language": "en",
        "category_id": "C001",
        "state_code": "IN-MH",
        "district_code": "IN-MH-NANDED",
        "taluka_code": "IN-MH-NANDED-NANDED",
        "address": "Lane 4, Kothrud",
        "landmark": "Near Water Tank",
        "accuracy_accepted": True,
        "evidence_relevance_accepted": True,
        "consequences_accepted": False,  # Unchecked declaration MUST block!
    }

    # Missing Idempotency-Key rejected
    assert client.post("/api/v1/grievances", headers=headers, json=payload).status_code == 422

    # Unchecked declaration blocked
    assert (
        client.post(
            "/api/v1/grievances",
            headers={**headers, "Idempotency-Key": "idem-guest-001"},
            json=payload,
        ).status_code
        == 422
    )

    # Valid atomic submit creates exactly ONE Grievance ID & receipt!
    payload["consequences_accepted"] = True
    submit_1 = client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": "idem-guest-001"},
        json=payload,
    )
    assert submit_1.status_code == 201
    ref_1 = submit_1.json()["data"]["public_reference"]
    assert ref_1.startswith("GRV-")
    assert submit_1.json()["data"]["evidence_counts"] == {"IMAGE": 10, "VIDEO": 3, "PDF": 3}
    assert submit_1.json()["data"]["guest_receipt_warning"]

    # Replay with SAME Idempotency-Key returns EXACT SAME Grievance ID (zero duplicates!)
    submit_2 = client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": "idem-guest-001"},
        json=payload,
    )
    assert submit_2.status_code == 201
    assert submit_2.json()["data"]["public_reference"] == ref_1

    with session_factory() as db:
        assert len(db.scalars(select(Grievance)).all()) == 1
        assert len(db.scalars(select(Declaration)).all()) == 1
        assert len(db.scalars(select(SlaInstance)).all()) == 1

    assert any(ref_1 in m.body_text for m in get_mock_outbox())


def test_eicar_malware_signature_quarantined_and_blocks_submission(intake_client) -> None:
    client, _ = intake_client
    d_res = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "guest_email": "scan@example.com",
            "guest_mobile": "9876501234",
        },
    )
    draft_id = d_res.json()["data"]["id"]
    headers = {"X-Guest-Draft-Token": d_res.json()["data"]["guest_draft_token"]}

    up = client.post(
        f"/api/v1/grievances/drafts/{draft_id}/uploads",
        headers=headers,
        files={"file": ("bad.pdf", EICAR_PDF, "application/pdf")},
    )
    assert up.status_code == 201
    assert up.json()["data"]["scan_status"] == "REJECTED"
    file_id = up.json()["data"]["id"]

    # Submitting with quarantined file attached MUST fail
    bad_submit = client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": "idem-scan-001"},
        json={
            "draft_id": draft_id,
            "title": "Valid complaint title",
            "description": "Long enough complaint description for testing quarantine gate.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert bad_submit.status_code == 422

    # Removing quarantined file unblocks submission cleanly
    assert (
        client.delete(
            f"/api/v1/grievances/drafts/{draft_id}/uploads/{file_id}",
            headers=headers,
        ).status_code
        == 200
    )
    ok_submit = client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": "idem-scan-002"},
        json={
            "draft_id": draft_id,
            "title": "Valid complaint title",
            "description": "Long enough complaint description for testing quarantine gate.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert ok_submit.status_code == 201

    # Reusing Idempotency-Key with DIFFERENT payload MUST return 409 CONFLICT!
    conflict = client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": "idem-scan-002"},
        json={
            "draft_id": draft_id,
            "title": "Tampered different title",
            "description": "Different body attempting to collide on same idempotency key.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert conflict.status_code == 409

    # Malformed draft_id UUID returns 422 (NOT 500)
    bad_uuid = client.post(
        "/api/v1/grievances",
        headers={"Idempotency-Key": "idem-bad-uuid-001"},
        json={
            "draft_id": "not-a-valid-uuid",
            "title": "Valid title here",
            "description": "Valid description longer than ten characters.",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert bad_uuid.status_code == 422


def test_fail_closed_malware_mode_never_marks_unverified_file_clean(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("MALWARE_SCAN_MODE", "fail_closed")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "fc_uploads"))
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
    client = TestClient(app)

    d_res = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "guest_email": "fc@example.com",
            "guest_mobile": "9811111111",
        },
    )
    draft_id = d_res.json()["data"]["id"]
    headers = {"X-Guest-Draft-Token": d_res.json()["data"]["guest_draft_token"]}

    up = client.post(
        f"/api/v1/grievances/drafts/{draft_id}/uploads",
        headers=headers,
        files={"file": ("photo.jpg", FAKE_JPG, "image/jpeg")},
    )
    assert up.status_code == 201
    assert up.json()["data"]["scan_status"] == "PENDING"
    get_settings.cache_clear()


def test_authenticated_citizen_draft_resume_upload_and_30min_edit_window(intake_client) -> None:
    import re

    from app.services.email_service import get_mock_outbox

    client, session_factory = intake_client
    client.post(
        "/api/v1/auth/register",
        json={
            "display_name": "Priya Kulkarni",
            "email": "priya@example.com",
            "mobile": "9822334455",
            "password": "CitizenPassword1!",
            "confirm_password": "CitizenPassword1!",
        },
    )
    otp = next(
        re.search(r"\b(\d{6})\b", m.body_text).group(1)
        for m in reversed(get_mock_outbox())
        if m.to_email == "priya@example.com"
    )
    client.post(
        "/api/v1/auth/verify-otp",
        json={"email": "priya@example.com", "purpose": "SIGNUP", "otp": otp},
    )
    login = client.post(
        "/api/v1/auth/login",
        json={
            "identifier": "priya@example.com",
            "password": "CitizenPassword1!",
            "door": "citizen",
        },
    )
    csrf = {"X-CSRF-Token": login.json()["data"]["csrf_token"]}

    d_res = client.post(
        "/api/v1/grievances/drafts",
        headers=csrf,
        json={
            "submission_mode": "REGISTERED_CITIZEN",
            "locale": "mr",
            "payload": {"title": "Broken streetlight near school"},
        },
    )
    assert d_res.status_code == 201
    draft_id = d_res.json()["data"]["id"]

    listing = client.get("/api/v1/grievances/drafts")
    assert listing.status_code == 200
    assert listing.json()["data"]["total"] == 1

    up = client.post(
        f"/api/v1/grievances/drafts/{draft_id}/uploads",
        headers=csrf,
        files={"file": ("light.png", FAKE_PNG, "image/png")},
    )
    assert up.status_code == 201
    assert up.json()["data"]["scan_status"] == "CLEAN"

    sub = client.post(
        "/api/v1/grievances",
        headers={**csrf, "Idempotency-Key": "idem-cit-001"},
        json={
            "draft_id": draft_id,
            "title": "Broken streetlight near school",
            "description": "Streetlight outside primary school has not worked for 5 nights.",
            "language": "en",
            "category_id": "C001",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert sub.status_code == 201
    assert sub.json()["data"]["submission_mode"] == "REGISTERED_CITIZEN"
    assert sub.json()["data"]["guest_receipt_warning"] is None

    with session_factory() as db:
        grv = db.scalar(
            select(Grievance).where(
                Grievance.public_reference == sub.json()["data"]["public_reference"]
            )
        )
        assert grv is not None
        assert grv.edit_window_expires_at is not None
