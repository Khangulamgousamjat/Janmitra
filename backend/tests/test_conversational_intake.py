"""Tests for 01 Conversational Intake (EN/HI/MR voice/text -> structured advisory draft)."""

from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.agents.utils import detect_language_script
from app.core.config import get_settings
from app.db.base import Base
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


@pytest.fixture()
def intake_v2_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "private_uploads"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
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
    yield TestClient(app)
    get_settings.cache_clear()


def test_marathi_vs_hindi_detection_with_shared_kripaya() -> None:
    assert (
        detect_language_script("कृपया हमारे इलाके में तीन दिन से पानी नहीं आ रहा है।") == "hi"
    )
    assert (
        detect_language_script("कृपया आमच्या भागात तीन दिवसांपासून पाणी येत नाही आहे.") == "mr"
    )
    assert detect_language_script("No drinking water near bus stand since 3 days.") == "en"


def test_structure_endpoint_extracts_full_payload_offline(intake_v2_client: TestClient) -> None:
    res = intake_v2_client.post(
        "/api/v1/intake/structure",
        json={
            "raw_text": (
                "Live wire hanging dangerously near Loha high school gate! "
                "Please fix urgently before children get hurt."
            ),
            "has_evidence": False,
            "has_gps": False,
        },
    )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["confirmation_required"] is True
    assert data["detected_language"] == "en"
    assert data["suggested_category_id"] is not None
    assert data["suggested_title"]
    assert data["ai_summary"]
    assert data["extracted_location"]["taluka_name"] == "Loha"
    assert data["extracted_location"]["landmark"] is not None
    assert data["advisory_urgency"]["level"] == "CRITICAL"
    assert data["advisory_urgency"]["advisory_only"] is True
    missing_fields = {m["field"] for m in data["missing_details"]}
    assert "duration" in missing_fields
    assert "evidence" in missing_fields


def test_structure_endpoint_marathi_and_mocked_gemini(intake_v2_client: TestClient) -> None:
    mock_parsed = {
        "category_id": "C003",
        "title": "बस स्थानकाजवळ पाणीपुरवठा बंद",
        "description": "अर्धापूर बस स्थानकाजवळ तीन दिवसांपासून पिण्याचे पाणी येत नाही.",
        "location": {
            "taluka_code": "IN-MH-NANDED-ARDHAPUR",
            "address": "बस स्थानक परिसर",
            "landmark": "बस स्थानक",
        },
        "urgency": "HIGH",
        "urgency_rationale": "तीन दिवसांपासून पिण्याच्या पाण्याची समस्या.",
        "missing_details": [
            {
                "field": "evidence",
                "label": "पुरावा",
                "prompt": "शक्य असल्यास फोटो जोडा.",
            }
        ],
        "follow_up_questions": ["किती घरे प्रभावित झाली आहेत?"],
    }
    with patch(
        "app.services.intake_service.generate_structured_json",
        return_value=(mock_parsed, "gemini", "gemini-2.5-flash"),
    ):
        res = intake_v2_client.post(
            "/api/v1/intake/structure",
            json={
                "raw_text": "आमच्या अर्धापूर बस स्थानकाजवळ तीन दिवसांपासून पाणी येत नाही आहे.",
            },
        )
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["ai_status"] == "gemini_advisory"
    assert data["detected_language"] == "mr"
    assert data["suggested_category_id"] == "C003"
    assert data["extracted_location"]["taluka_name"] == "Ardhapur"
    assert data["advisory_urgency"]["level"] == "HIGH"
    assert data["missing_details"][0]["field"] == "evidence"
    assert data["confirmation_required"] is True


def test_draft_analyse_reuses_structured_payload_and_preserves_contract(
    intake_v2_client: TestClient,
) -> None:
    d_res = intake_v2_client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "mr",
            "guest_email": "citizen@example.com",
            "guest_mobile": "9876543210",
            "payload": {
                "title": "पाणीपुरवठा बंद",
                "description": "भोकर प्रभाग 4 मध्ये 3 दिवसांपासून पाणी नाही.",
            },
        },
    )
    assert d_res.status_code == 201
    draft_id = d_res.json()["data"]["id"]
    token = d_res.json()["data"]["guest_draft_token"]

    a_res = intake_v2_client.post(
        f"/api/v1/grievances/drafts/{draft_id}/analyse",
        headers={"X-Guest-Draft-Token": token},
    )
    assert a_res.status_code == 200
    data = a_res.json()["data"]
    assert data["suggested_category_id"] is not None
    assert data["detected_language"] == "mr"
    assert data["extracted_location"]["taluka_name"] == "Bhokar"
    assert data["advisory_urgency"]["advisory_only"] is True
    assert "ai_summary" in data
    assert "follow_up_questions" in data
    assert "missing_details" in data
    assert data["confirmation_required"] is True
