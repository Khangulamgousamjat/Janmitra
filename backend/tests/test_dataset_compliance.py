"""Dataset pack compliance tests (HackFusion_Dataset_Guide.pdf full checklist)."""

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
from app.models.identity import (
    AuthIdentity,
    Department,
    DepartmentChannel,
    Role,
    User,
    UserRoleAssignment,
)
from app.models.reference import Category, DemoHistoricalGrievance
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


@pytest.fixture()
def ds_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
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
    yield TestClient(app), TestingSession
    get_settings.cache_clear()
    clear_mock_outbox()


def test_all_three_csv_joins_counts_and_safety_invariants(ds_env) -> None:
    _, session_factory = ds_env
    with session_factory() as db:
        cats = db.scalars(select(Category)).all()
        depts = db.scalars(select(Department)).all()
        hist = db.scalars(select(DemoHistoricalGrievance)).all()
        channels = db.scalars(select(DepartmentChannel)).all()

        assert len(cats) == 30
        assert len(depts) == 20
        assert len(hist) == 800

        dept_ids = {d.id for d in depts}
        cat_ids = {c.id for c in cats}
        assert all(c.responsible_department_id in dept_ids for c in cats)
        assert all(h.category_id in cat_ids for h in hist)
        assert all(h.department_id in dept_ids for h in hist)

        # Synthetic .invalid / MOCK-WEBHOOK-* contacts must NEVER be marked real!
        for ch in channels:
            if ".invalid" in ch.endpoint_ref or "MOCK-WEBHOOK-" in ch.endpoint_ref:
                assert ch.is_real_contact is False

        # Sensitive historical rows must NEVER be marked ai_auto_closed=True
        for h in hist:
            if h.sensitive:
                assert h.ai_auto_closed is False


def test_officer_history_endpoint_sentiment_and_langfuse_trace_url(
    ds_env, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, session_factory = ds_env

    # Submit a complaint containing urgent cue -> sentiment URGENT_DISTRESSED
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": "ds@example.com",
            "guest_mobile": "9876543210",
            "payload": {"title": "Urgent danger near school", "description": "Live wire danger."},
        },
    )
    tok = d.json()["data"]["guest_draft_token"]
    s = client.post(
        "/api/v1/grievances",
        headers={"Idempotency-Key": "idem-ds-sent", "X-Guest-Draft-Token": tok},
        json={
            "draft_id": d.json()["data"]["id"],
            "title": "Urgent danger near school",
            "description": "Exposed live wire posing immediate danger near school gate.",
            "language": "en",
            "category_id": "C010",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    pub_ref = s.json()["data"]["public_reference"]

    # Configure Langfuse host/keys -> real trace_url returned (never fabricated when unset)
    monkeypatch.setenv("LANGFUSE_PUBLIC_KEY", "pk-test")
    monkeypatch.setenv("LANGFUSE_SECRET_KEY", "sk-test")
    monkeypatch.setenv("LANGFUSE_HOST", "https://cloud.langfuse.com")
    get_settings.cache_clear()

    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == pub_ref))
        assert grv is not None
        detail = execute_eight_node_pipeline(db, grv=grv, correlation_id="cid-ds-1")
        assert detail["trace_url"] is not None
        assert detail["trace_url"].startswith("https://cloud.langfuse.com/trace/")
        intake = next(st for st in detail["steps"] if st["step_name"] == "intake")
        assert intake["output"]["data"]["sentiment"] == "URGENT_DISTRESSED"

    # Login staff and verify GET /api/v1/officer/history + sentiment in officer detail
    email = "ds-admin@gov.invalid"
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.DEVELOPER_MAIN_ADMIN))
        assert role is not None
        u = User(
            display_name="Dataset Admin",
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

    h_res = client.get("/api/v1/officer/history?category_id=C018&sensitive=true&limit=10")
    assert h_res.status_code == 200
    assert h_res.json()["data"]["data_origin"] == "SYNTHETIC_DEMO"
    assert h_res.json()["data"]["total"] >= 1
    assert all(item["ai_auto_closed"] is False for item in h_res.json()["data"]["items"])

    det = client.get(f"/api/v1/officer/grievances/{pub_ref}")
    assert det.status_code == 200
    assert det.json()["data"]["ai_advisory"]["sentiment"] == "URGENT_DISTRESSED"


def test_mock_backend_endpoints_and_mandatory_ai_system_actor_log(ds_env) -> None:
    """Verify Section B [01]-[03]: hosted datasets, agent interaction & AI_SYSTEM audit spec."""
    client, session_factory = ds_env

    # Submit a SENSITIVE grievance (C017 -> human-gated, MUST still log AI_SYSTEM AuditEvent!)
    draft = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": "sens-actor@example.com",
            "guest_mobile": "9876543210",
            "payload": {
                "title": "Workplace harassment complaint",
                "description": "Sensitive case.",
            },
        },
    )
    tok = draft.json()["data"]["guest_draft_token"]
    sub = client.post(
        "/api/v1/grievances",
        headers={"Idempotency-Key": "idem-ai-actor-sens", "X-Guest-Draft-Token": tok},
        json={
            "draft_id": draft.json()["data"]["id"],
            "title": "Workplace harassment complaint",
            "description": "Confidential harassment report requiring human review.",
            "language": "en",
            "category_id": "C017",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    pub_ref = sub.json()["data"]["public_reference"]

    with session_factory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == pub_ref))
        assert grv is not None
        detail = execute_eight_node_pipeline(db, grv=grv, correlation_id="cid-actor-spec")
        actor_log = detail["ai_actor_log"]
        assert actor_log["actor"] == "AI_SYSTEM"
        assert set(actor_log.keys()) == {"actor", "model", "confidence", "timestamp", "reasoning"}
        assert 0.0 <= actor_log["confidence"] <= 1.0
        assert actor_log["model"]
        assert actor_log["timestamp"]
        assert actor_log["reasoning"]

    # Login Main Admin
    email = "audit-main@gov.invalid"
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.DEVELOPER_MAIN_ADMIN))
        assert role is not None
        u = User(
            display_name="Audit Main Admin",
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

    # [01] Hosted mock backend datasets
    cats_res = client.get("/api/v1/officer/categories")
    assert cats_res.status_code == 200
    assert cats_res.json()["data"]["total"] == 30
    assert cats_res.json()["data"]["source_of_truth"] == "grievance_category_master"

    depts_res = client.get("/api/v1/officer/departments")
    assert depts_res.status_code == 200
    assert depts_res.json()["data"]["total"] == 20
    assert all(d["is_mock_data"] is True for d in depts_res.json()["data"]["items"])

    assets_res = client.get("/api/v1/agents/data-assets")
    assert assets_res.status_code == 200
    assets_data = assets_res.json()["data"]
    assert assets_data["cms_provided"] is False
    assert assets_data["backend_hosted"] is True
    assert assets_data["assets"]["grievance_category_master"]["rows"] == 30
    assert assets_data["assets"]["mock_grievance_history"]["rows"] == 800
    assert assets_data["assets"]["department_directory"]["rows"] == 20
    assert assets_data["runtime_counts"]["ai_system_audit_events"] >= 1

    # [03] Mandatory AI_SYSTEM actor filter on BOTH audit endpoints
    ai_logs = client.get("/api/v1/admin/main/audit-logs?actor_type=AI_SYSTEM")
    assert ai_logs.status_code == 200
    ai_items = ai_logs.json()["data"]["items"]
    assert len(ai_items) >= 1
    assert all(it["actor"] == "AI_SYSTEM" and it["actor_type"] == "AI_SYSTEM" for it in ai_items)
    assert set(ai_items[0]["ai_actor_log"].keys()) == {
        "actor",
        "model",
        "confidence",
        "timestamp",
        "reasoning",
    }

    human_logs = client.get("/api/v1/admin/main/audit-logs?actor_type=HUMAN")
    assert human_logs.status_code == 200
    assert all(
        it["actor_type"] not in {"AI_SYSTEM", "SYSTEM"}
        for it in human_logs.json()["data"]["items"]
    )

    wf_ai_logs = client.get("/api/v1/admin/audit-events?actor_type=AI_SYSTEM")
    assert wf_ai_logs.status_code == 200
    assert len(wf_ai_logs.json()["data"]["items"]) >= 1
    assert wf_ai_logs.json()["data"]["items"][0]["ai_actor_log"]["actor"] == "AI_SYSTEM"
