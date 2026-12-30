"""Tests for Section C Observability: per-span Langfuse emission, handoffs & public trace API."""

import io
import json
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.agents.pipeline import execute_eight_node_pipeline
from app.core.config import get_settings
from app.db.base import Base
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance
from app.services.email_service import clear_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


class _FakeHttpResponse(io.BytesIO):
    status = 200

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        self.close()


@pytest.fixture()
def obs_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "private_uploads"))
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("LANGFUSE_PUBLIC_KEY", "pk-obs-test")
    monkeypatch.setenv("LANGFUSE_SECRET_KEY", "sk-obs-test")
    monkeypatch.setenv("LANGFUSE_HOST", "https://cloud.langfuse.com")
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


def test_langfuse_per_span_batch_and_public_trace_redaction(
    obs_env, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, session_factory = obs_env
    captured_batches: list[dict[str, Any]] = []

    def _fake_urlopen(req, timeout=6):  # noqa: ARG001
        raw = req.data.decode("utf-8")
        captured_batches.append(json.loads(raw))
        return _FakeHttpResponse(b'{"successes":[]}')

    monkeypatch.setattr("app.services.llm_service.urllib.request.urlopen", _fake_urlopen)

    # 1. Submit a NON-sensitive grievance containing email & phone (must be scrubbed publicly)
    d1 = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": "citizen.secret@example.com",
            "guest_mobile": "9876543210",
            "payload": {"title": "Streetlight out", "description": "Pole broken."},
        },
    )
    s1 = client.post(
        "/api/v1/grievances",
        headers={
            "Idempotency-Key": "idem-obs-pub-1",
            "X-Guest-Draft-Token": d1.json()["data"]["guest_draft_token"],
        },
        json={
            "draft_id": d1.json()["data"]["id"],
            "title": "Streetlight out near bus stop",
            "description": "Lamp not working; call 9876543210 or citizen.secret@example.com.",
            "language": "en",
            "category_id": "C010",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    ref1 = s1.json()["data"]["public_reference"]

    # 2. Submit a SENSITIVE grievance (C017 — text MUST be redacted on public traces)
    d2 = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": "hidden.person@example.com",
            "guest_mobile": "9123456789",
            "payload": {"title": "Sensitive harassment", "description": "Protected report."},
        },
    )
    s2 = client.post(
        "/api/v1/grievances",
        headers={
            "Idempotency-Key": "idem-obs-sens-2",
            "X-Guest-Draft-Token": d2.json()["data"]["guest_draft_token"],
        },
        json={
            "draft_id": d2.json()["data"]["id"],
            "title": "Harassment complaint at office",
            "description": "Confidential private incident phrase XYZ_SECRET_TOKEN.",
            "language": "en",
            "category_id": "C017",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    ref2 = s2.json()["data"]["public_reference"]

    captured_batches.clear()
    with session_factory() as db:
        g1 = db.scalar(select(Grievance).where(Grievance.public_reference == ref1))
        g2 = db.scalar(select(Grievance).where(Grievance.public_reference == ref2))
        assert g1 is not None and g2 is not None
        detail1 = execute_eight_node_pipeline(db, grv=g1, correlation_id="cid-obs-1")
        detail2 = execute_eight_node_pipeline(db, grv=g2, correlation_id="cid-obs-2")

    # Verify full per-span Langfuse ingestion batch
    assert len(captured_batches) == 2
    batch1 = captured_batches[0]["batch"]
    types = [e["type"] for e in batch1]
    assert "trace-create" in types
    span_bodies = [e["body"] for e in batch1 if e["type"] == "span-create"]
    span_names = {b["name"] for b in span_bodies}
    assert "agentic_redressal_pipeline" in span_names
    for expected in (
        "01_intake",
        "02_classification",
        "03_rag_context",
        "04_duplicate_detection",
        "05_policy_gate",
        "06_priority_sla",
        "07_department_routing",
        "08_action_workflow",
    ):
        assert expected in span_names

    rag_span = next(b for b in span_bodies if b["name"] == "03_rag_context")
    assert "retrieved_case_ids" in rag_span["output"]
    assert "handoff_from_previous" in rag_span["input"]

    pol_span = next(b for b in span_bodies if b["name"] == "05_policy_gate")
    assert "decision" in pol_span["output"]
    assert "rule_ids" in pol_span["output"]

    # Zero PII in Langfuse batch for both runs
    blob_all = json.dumps(captured_batches)
    assert "citizen.secret@example.com" not in blob_all
    assert "hidden.person@example.com" not in blob_all
    assert "9876543210" not in blob_all
    assert "XYZ_SECRET_TOKEN" not in blob_all

    # Verify PUBLIC read-only endpoints work with ZERO authentication
    list_res = client.get("/api/v1/public/traces?limit=10")
    assert list_res.status_code == 200
    assert list_res.json()["data"]["observability_configured"] is True
    assert list_res.json()["data"]["total"] >= 2

    pub1 = client.get(f"/api/v1/public/traces/{detail1['id']}")
    assert pub1.status_code == 200
    p1 = pub1.json()["data"]
    assert [s["key"] for s in p1["pipeline_flow"]] == [
        "INTAKE",
        "VECTOR_RAG",
        "POLICY_GATE",
        "DECISION",
        "ACTION",
    ]
    assert len(p1["handoff_chain"]) == 6
    assert p1["trace_url"].startswith("https://cloud.langfuse.com/trace/")
    assert p1["ai_actor_log"]["actor"] == "AI_SYSTEM"
    p1_blob = json.dumps(p1)
    assert "citizen.secret@example.com" not in p1_blob
    assert "9876543210" not in p1_blob

    # Sensitive case MUST be redacted publicly
    pub2 = client.get(f"/api/v1/public/traces/{detail2['id']}")
    assert pub2.status_code == 200
    p2 = pub2.json()["data"]
    assert p2["redacted_for_privacy"] is True
    assert "Protected content redacted" in p2["ai_actor_log"]["reasoning"]
    assert "XYZ_SECRET_TOKEN" not in json.dumps(p2)
    assert "hidden.person@example.com" not in json.dumps(p2)
