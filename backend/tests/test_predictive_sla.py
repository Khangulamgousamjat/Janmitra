"""Tests for 05 Predictive Intelligence — History vs SLA, Chronic Recurrence & Bottlenecks."""

import re
from datetime import UTC, datetime, timedelta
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
from app.db.enums import AccountStatus, AuthProvider, RoleCode, SlaState
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance, SlaInstance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import Escalation
from app.services.email_service import clear_mock_outbox, get_mock_outbox
from app.services.workflow_service import run_idempotent_sla_escalations

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


@pytest.fixture()
def pred_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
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


def _submit_guest(client: TestClient, *, category_id: str, title: str, key: str) -> str:
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": f"{key}@example.com",
            "guest_mobile": "9876543210",
            "payload": {"title": title, "description": f"{title} in Nanded ward 4 repeatedly."},
        },
    )
    assert d.status_code == 201
    draft_id = d.json()["data"]["id"]
    tok = d.json()["data"]["guest_draft_token"]
    s = client.post(
        "/api/v1/grievances",
        headers={"Idempotency-Key": f"idem-{key}", "X-Guest-Draft-Token": tok},
        json={
            "draft_id": draft_id,
            "title": title,
            "description": f"{title} in Nanded ward 4 repeatedly since last week.",
            "language": "en",
            "category_id": category_id,
            "taluka_code": "IN-MH-NANDED-NANDED",
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert s.status_code == 201
    return s.json()["data"]["public_reference"]


def test_history_vs_sla_chronic_recurrence_and_preemptive_alerts(pred_env) -> None:
    client, session_factory = pred_env

    # Create 3 live grievances in same category + taluka to trigger chronic recurrence
    _submit_guest(client, category_id="C001", title="Pothole on main road 1", key="rec-1")
    _submit_guest(client, category_id="C001", title="Pothole on main road 2", key="rec-2")
    ref_3 = _submit_guest(client, category_id="C001", title="Pothole on main road 3", key="rec-3")

    with session_factory() as db:
        g3 = db.scalar(select(Grievance).where(Grievance.public_reference == ref_3))
        assert g3 is not None
        detail = execute_eight_node_pipeline(db, grv=g3, correlation_id="cid-pred-1")
        fc = detail["delay_forecast"]
        assert fc["history_sample_count"] > 0
        assert fc["history_avg_resolution_days"] is not None
        assert fc["chronic_recurrence_detected"] is True
        assert fc["live_recurrence_30d"] >= 2
        assert fc["breach_risk_forecast"] in {"HIGH", "CRITICAL"}

        # Move SLA to 45% elapsed -> triggers PREDICTIVE_HIGH_RISK BEFORE 75% deadline!
        sla = db.scalar(
            select(SlaInstance).where(
                SlaInstance.grievance_id == g3.id, SlaInstance.state == SlaState.ACTIVE
            )
        )
        assert sla is not None
        now = datetime.now(UTC)
        sla.started_at = now - timedelta(hours=45)
        sla.resolution_due_at = now + timedelta(hours=55)
        db.commit()

        r1 = run_idempotent_sla_escalations(db, correlation_id="cid-pred-sweep-1")
        assert r1["predictive_risk_alerts"] >= 1
        assert r1["breached_marked"] == 0

        # Idempotent re-run creates ZERO duplicate predictive alerts
        r2 = run_idempotent_sla_escalations(db, correlation_id="cid-pred-sweep-2")
        assert r2["predictive_risk_alerts"] == 0

        esc = db.scalar(
            select(Escalation).where(
                Escalation.grievance_id == g3.id,
                Escalation.escalation_type == "PREDICTIVE_HIGH_RISK",
            )
        )
        assert esc is not None

    # Verify State Admin bottleneck insights endpoint analyzes all 800 history rows!
    email = "state-bn@gov.invalid"
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.STATE_ADMIN))
        assert role is not None
        u = User(
            display_name="State Supervisor",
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

    bn = client.get("/api/v1/admin/state/bottlenecks")
    assert bn.status_code == 200
    data = bn.json()["data"]
    assert data["summary"]["total_history_analyzed"] == 800
    assert len(data["departments"]) >= 15
    assert len(data["recurrence_hotspots"]) >= 1
    assert any(t["public_reference"] == ref_3 for t in data["at_risk_tickets"])
