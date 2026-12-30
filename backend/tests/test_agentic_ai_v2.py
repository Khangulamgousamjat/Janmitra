"""Tests for Agentic AI v2 upgrades:
1. Cross-language semantic RAG (cosine similarity) + vector re-index.
2. Duplicate detection with GPS Haversine distance.
3. Workload-aware delay prediction (queue load, staff count, breach probability, 75% warning).
4. Safe autonomous backend execution (EXECUTED_SAFE vs human-gated PROPOSED_SAFE).
5. Proactive PRE_BREACH_75 + SLA_BREACH idempotent escalation + fail-closed CRON_SECRET endpoint.
"""

import re
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.agents.pipeline import execute_eight_node_pipeline
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import (
    AccountStatus,
    AuthProvider,
    GrievanceStatus,
    RoleCode,
    SlaState,
)
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.ai import AiActionExecution, DuplicateCandidate, HistoricalCaseEmbedding
from app.models.grievance import Assignment, Grievance, GrievanceLocation, SlaInstance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.reference import DemoHistoricalGrievance
from app.models.workflow import Escalation, Notification
from app.services.email_service import clear_mock_outbox, get_mock_outbox
from app.services.embedding_service import (
    clear_embedding_cache,
    cosine_similarity,
    haversine_meters,
)
from app.services.workflow_service import run_idempotent_sla_escalations

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def v2_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    clear_embedding_cache()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "v2_uploads"))
    monkeypatch.setenv("LANGFUSE_PUBLIC_KEY", "")
    monkeypatch.setenv("LANGFUSE_SECRET_KEY", "")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("CRON_SECRET", "test-cron-secret-12345")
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
    clear_embedding_cache()


def _create_guest_grv(
    client: TestClient,
    *,
    title: str,
    description: str,
    category_id: str,
    language: str = "en",
    lat: float | None = None,
    lng: float | None = None,
    idem_key: str,
) -> str:
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": language,
            "guest_email": "v2@example.com",
            "guest_mobile": "9876543210",
        },
    )
    res = client.post(
        "/api/v1/grievances",
        headers={
            "X-Guest-Draft-Token": d.json()["data"]["guest_draft_token"],
            "Idempotency-Key": idem_key,
        },
        json={
            "draft_id": d.json()["data"]["id"],
            "title": title,
            "description": description,
            "language": language,
            "category_id": category_id,
            "latitude": lat,
            "longitude": lng,
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert res.status_code == 201
    return res.json()["data"]["public_reference"]


def _seed_local_admin(session_factory, email: str) -> User:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.DISTRICT_MUNICIPAL_ADMIN))
        u = User(
            display_name="Duty Officer",
            email_normalized=email,
            password_hash=hash_password("OfficerPass1!"),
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
        return u


def test_cosine_and_haversine_math() -> None:
    assert cosine_similarity([1.0, 0.0, 0.0], [1.0, 0.0, 0.0]) == 1.0
    assert cosine_similarity([1.0, 0.0], [0.0, 1.0]) == 0.0
    # ~111m per 0.001 deg latitude
    dist = haversine_meters(19.1660, 77.3190, 19.1670, 77.3190)
    assert dist is not None and 90 <= dist <= 130
    assert haversine_meters(None, 77.3, 19.1, 77.3) is None


def test_semantic_rag_and_gps_duplicate_detection(v2_env) -> None:
    client, session_factory = v2_env

    # Seed one historical case embedding directly
    with session_factory() as db:
        hist = db.scalar(select(DemoHistoricalGrievance))
        assert hist is not None
        db.add(
            HistoricalCaseEmbedding(
                source_record_id=hist.source_grievance_id,
                source_dataset="mock_grievance_history",
                text_hash="h1",
                embedding_model="gemini:text-embedding-004",
                embedding_version="v2",
                chunk_index=0,
                embedding_json=[0.9, 0.1, 0.0],
            )
        )
        db.commit()

    # Create two cross-language grievances 110m apart (Marathi vs English)
    ref_en = _create_guest_grv(
        client,
        title="No water supply near bus stand",
        description="Drinking water pipeline completely dry for two days near bus stand.",
        category_id="C003",
        language="en",
        lat=19.1660,
        lng=77.3190,
        idem_key="idem-v2-dup-en",
    )
    ref_mr = _create_guest_grv(
        client,
        title="बस स्थानकाजवळ पाणी नाही",
        description="दोन दिवसांपासून पिण्याचे पाणी येत नाही आहे.",
        category_id="C003",
        language="mr",
        lat=19.1670,
        lng=77.3190,
        idem_key="idem-v2-dup-mr",
    )

    with (
        patch(
            "app.agents.pipeline.generate_embedding",
            return_value=([0.92, 0.08, 0.0], "gemini:text-embedding-004"),
        ),
        session_factory() as db,
    ):
        grv_mr = db.scalar(select(Grievance).where(Grievance.public_reference == ref_mr))
        assert grv_mr is not None
        loc_mr = db.scalar(
            select(GrievanceLocation).where(GrievanceLocation.grievance_id == grv_mr.id)
        )
        assert loc_mr is not None
        detail = execute_eight_node_pipeline(db, grv=grv_mr, correlation_id="cid-v2-sem")

    assert detail["workflow_version"] == "janmitra-8node-state-pipeline-v2"
    assert detail["retrieval_method"] == "semantic_embedding"
    dup_step = next(s for s in detail["steps"] if s["step_name"] == "duplicate_detection")
    cands = dup_step["output"]["data"]["candidates"]
    assert any(c["candidate_public_reference"] == ref_en for c in cands)
    matched = next(c for c in cands if c["candidate_public_reference"] == ref_en)
    assert matched["matching_method"] == "semantic_embedding"
    assert matched["geo_distance_m"] is not None and matched["geo_distance_m"] < 500
    with session_factory() as db:
        assert len(db.scalars(select(DuplicateCandidate)).all()) >= 1


def test_workload_delay_prediction_and_safe_autonomous_dispatch(v2_env) -> None:
    client, session_factory = v2_env
    _seed_local_admin(session_factory, "officer-auto@gov.invalid")

    ref_std = _create_guest_grv(
        client,
        title="Broken footpath tiles on MG Road",
        description="Multiple concrete footpath slabs broken creating pedestrian trip risk.",
        category_id="C002",
        idem_key="idem-v2-auto-ok",
    )
    ref_sens = _create_guest_grv(
        client,
        title="Exposed high voltage live wire",
        description="Live electrical wire hanging dangerously over street near school gate.",
        category_id="C010",
        idem_key="idem-v2-auto-sens",
    )

    mock_llm_ok = (
        {
            "category_id": "C002",
            "confidence": 0.94,
            "summary": "Damaged footpath slabs on MG Road.",
            "rationale": "Standard infrastructure issue under PWD.",
        },
        "gemini",
        "gemini-2.5-flash",
    )
    mock_llm_sens = (
        {
            "category_id": "C010",
            "confidence": 0.96,
            "summary": "Exposed live wire near school.",
            "rationale": "Critical electrical hazard.",
        },
        "gemini",
        "gemini-2.5-flash",
    )

    with session_factory() as db:
        grv_std = db.scalar(select(Grievance).where(Grievance.public_reference == ref_std))
        grv_sens = db.scalar(select(Grievance).where(Grievance.public_reference == ref_sens))
        with patch("app.agents.pipeline.generate_structured_json", return_value=mock_llm_ok):
            res_std = execute_eight_node_pipeline(db, grv=grv_std, correlation_id="cid-auto-ok")
        with patch("app.agents.pipeline.generate_structured_json", return_value=mock_llm_sens):
            res_sens = execute_eight_node_pipeline(db, grv=grv_sens, correlation_id="cid-auto-sens")

        # Standard non-sensitive high-confidence LLM run executes safe autonomous assignment
        assert res_std["autonomous_action_outcome"] == "EXECUTED_SAFE"
        assert res_std["delay_forecast"]["breach_probability"] >= 0.05
        assert res_std["delay_forecast"]["pre_breach_warning_at"] is not None
        db.refresh(grv_std)
        assert grv_std.status == GrievanceStatus.ASSIGNED
        assert (
            db.scalar(select(Assignment).where(Assignment.grievance_id == grv_std.id)) is not None
        )
        assert db.scalar(
            select(Notification).where(
                Notification.grievance_id == grv_std.id,
                Notification.event_type == "AI_AUTONOMOUS_DISPATCH",
            )
        ) is not None

        # Sensitive C010 strictly blocks autonomous execution even at 0.96 confidence!
        assert res_sens["autonomous_action_outcome"] == "PROPOSED_SAFE"
        assert res_sens["status"] == "HUMAN_REVIEW_REQUIRED"
        db.refresh(grv_sens)
        assert grv_sens.status == GrievanceStatus.SUBMITTED
        assert db.scalar(select(Assignment).where(Assignment.grievance_id == grv_sens.id)) is None
        assert db.scalar(
            select(AiActionExecution).where(
                AiActionExecution.target_id == str(grv_std.id),
                AiActionExecution.outcome == "EXECUTED_SAFE",
            )
        ) is not None


def test_pre_breach_75_warning_and_cron_secret_guard(v2_env) -> None:
    client, session_factory = v2_env
    ref = _create_guest_grv(
        client,
        title="Drainage blocked near market",
        description="Storm drain completely blocked before rains near main market lane.",
        category_id="C008",
        idem_key="idem-v2-sla-75",
    )

    now = datetime.now(UTC)
    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
        sla = db.scalar(select(SlaInstance).where(SlaInstance.grievance_id == grv.id))
        assert sla is not None
        # Move SLA to 80% elapsed (not yet overdue!)
        sla.started_at = now - timedelta(hours=80)
        sla.resolution_due_at = now + timedelta(hours=20)
        sla.state = SlaState.ACTIVE
        db.commit()

        sweep1 = run_idempotent_sla_escalations(db, correlation_id="cid-75-1")
        assert sweep1["pre_breach_warnings"] == 1
        assert sweep1["breached_marked"] == 0
        # Idempotent re-run creates ZERO duplicates!
        sweep2 = run_idempotent_sla_escalations(db, correlation_id="cid-75-2")
        assert sweep2["pre_breach_warnings"] == 0
        assert (
            db.scalar(
                select(Escalation).where(
                    Escalation.grievance_id == grv.id,
                    Escalation.escalation_type == "PRE_BREACH_75",
                )
            )
            is not None
        )

    # Cron endpoint fails closed without valid X-Cron-Secret
    assert client.post("/api/v1/internal/cron/sla-escalations").status_code == 403
    assert (
        client.post(
            "/api/v1/internal/cron/sla-escalations",
            headers={"X-Cron-Secret": "wrong-secret"},
        ).status_code
        == 403
    )
    ok = client.post(
        "/api/v1/internal/cron/sla-escalations",
        headers={"X-Cron-Secret": "test-cron-secret-12345"},
    )
    assert ok.status_code == 200
    assert "pre_breach_warnings" in ok.json()["data"]
