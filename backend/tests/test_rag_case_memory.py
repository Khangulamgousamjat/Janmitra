"""Tests for 03 Case Memory (RAG) — dense embeddings, top-5 history & reviewer rationale."""

import re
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
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.ai import HistoricalCaseEmbedding, RagRetrieval
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.reference import DemoHistoricalGrievance
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


@pytest.fixture()
def rag_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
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


def test_rag_persists_inbound_vector_synthesizes_resolutions_and_surfaces_to_reviewer(
    rag_env,
) -> None:
    client, session_factory = rag_env

    # Seed 5 historical embeddings (including resolved rows with resolution_text)
    with session_factory() as db:
        hist_rows = db.scalars(
            select(DemoHistoricalGrievance)
            .where(DemoHistoricalGrievance.resolution_text.is_not(None))
            .limit(6)
        ).all()
        assert len(hist_rows) >= 5
        for idx, row in enumerate(hist_rows):
            db.add(
                HistoricalCaseEmbedding(
                    source_record_id=row.source_grievance_id,
                    source_dataset="mock_grievance_history",
                    text_hash=f"h-rag-{idx}",
                    embedding_model="gemini:text-embedding-004",
                    embedding_version="v2",
                    chunk_index=0,
                    embedding_json=[1.0 - idx * 0.05, idx * 0.05, 0.0],
                )
            )
        db.commit()

    # Create inbound grievance as Guest
    d_res = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": "rag@example.com",
            "guest_mobile": "9876543210",
            "payload": {"title": "Broken bus shelter roof", "description": "Seating damaged."},
        },
    )
    assert d_res.status_code == 201
    draft_id = d_res.json()["data"]["id"]
    token = d_res.json()["data"]["guest_draft_token"]
    s_res = client.post(
        "/api/v1/grievances",
        headers={"Idempotency-Key": "idem-rag-v3-test", "X-Guest-Draft-Token": token},
        json={
            "draft_id": draft_id,
            "title": "Broken bus shelter roof",
            "description": "Bus stop roof leaking and seating damaged near main road.",
            "language": "en",
            "category_id": "C021",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert s_res.status_code == 201
    pub_ref = s_res.json()["data"]["public_reference"]

    with (
        patch(
            "app.agents.pipeline.generate_embedding",
            return_value=([0.98, 0.02, 0.0], "gemini:text-embedding-004"),
        ),
        session_factory() as db,
    ):
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == pub_ref))
        assert grv is not None
        detail = execute_eight_node_pipeline(db, grv=grv, correlation_id="cid-rag-v3")

        rag_ctx = detail["rag_context"]
        assert rag_ctx["top_k"] == 5
        assert rag_ctx["retrieval_method"] == "semantic_embedding"
        assert rag_ctx["inbound_embedding_saved"] is True
        assert rag_ctx["precedent_synthesis"]["total_retrieved"] == 5
        assert rag_ctx["precedent_synthesis"]["resolved_count"] >= 1
        assert "supporting evidence only" in rag_ctx["evidence_rationale"].lower()
        assert len(detail["rag_retrievals"]) == 5

        # Inbound live vector persisted for future case memory!
        saved_vec = db.scalar(
            select(HistoricalCaseEmbedding).where(
                HistoricalCaseEmbedding.source_dataset == "live_grievances",
                HistoricalCaseEmbedding.source_record_id == pub_ref,
            )
        )
        assert saved_vec is not None
        assert db.scalars(select(RagRetrieval)).all()

    # Authenticate Main Admin and verify officer detail exposes rag_precedents + rationale!
    email = "rag-admin@gov.invalid"
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.DEVELOPER_MAIN_ADMIN))
        assert role is not None
        u = User(
            display_name="RAG Admin",
            email_normalized=email,
            password_hash=hash_password("StrongPass#2026"),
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

    clear_mock_outbox()
    client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "StrongPass#2026", "door": "staff"},
    )
    sent = [m for m in get_mock_outbox() if m.to_email == email]
    otp = re.search(r"\b(\d{6})\b", sent[-1].body_text).group(1)  # type: ignore[union-attr]
    client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )

    det = client.get(f"/api/v1/officer/grievances/{pub_ref}")
    assert det.status_code == 200
    adv = det.json()["data"]["ai_advisory"]
    assert adv["rag_retrieval_method"] == "semantic_embedding"
    assert adv["rag_evidence_rationale"] is not None
    assert len(adv["rag_precedents"]) == 5
    assert any(p["resolution_text"] for p in adv["rag_precedents"])
    assert "Supporting precedent:" in adv["rationale_summary"]
