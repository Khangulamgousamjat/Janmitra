"""Tests for 06 Real-world Action (Tool Use) — WorkOrder webhooks & WhatsApp simulation."""

import re
from datetime import UTC, datetime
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
    NotificationChannel,
    RoleCode,
)
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.ai import AiActionExecution
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import Notification, WorkOrder
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


@pytest.fixture()
def tool_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    clear_mock_outbox()
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "private_uploads"))
    monkeypatch.setenv("AI_AUTONOMOUS_ACTIONS_ENABLED", "true")
    monkeypatch.setenv("AI_AUTONOMOUS_MIN_CONFIDENCE", "0.85")
    monkeypatch.setenv("WORKFLOW_WEBHOOK_URL", "")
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
            "payload": {"title": title, "description": f"{title} requiring field dispatch."},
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
            "description": f"{title} requiring field team dispatch today.",
            "language": "en",
            "category_id": category_id,
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert s.status_code == 201
    return s.json()["data"]["public_reference"]


def _seed_user(session_factory, email: str, role_code: RoleCode) -> None:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        assert role is not None
        u = User(
            display_name=f"Officer {role_code.value}",
            email_normalized=email,
            password_hash=hash_password("StrongPass#2026"),
            account_status=AccountStatus.ACTIVE,
            email_verified_at=datetime.now(UTC),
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


def test_autonomous_tool_dispatch_workorder_mock_webhook_and_whatsapp(tool_env) -> None:
    client, session_factory = tool_env
    _seed_user(session_factory, "field-tool@gov.invalid", RoleCode.DISTRICT_MUNICIPAL_ADMIN)

    ref_std = _submit_guest(
        client, category_id="C002", title="Broken footpath slab", key="tool-ok"
    )
    ref_sens = _submit_guest(
        client, category_id="C017", title="Confidential women safety issue", key="tool-sens"
    )

    with (
        patch(
            "app.agents.pipeline.generate_structured_json",
            return_value=(
                {
                    "category_id": "C002",
                    "confidence": 0.94,
                    "summary": "Footpath repair needed.",
                    "rationale": "Clear PWD issue.",
                },
                "gemini",
                "gemini-2.5-flash",
            ),
        ),
        session_factory() as db,
    ):
        g_ok = db.scalar(select(Grievance).where(Grievance.public_reference == ref_std))
        assert g_ok is not None
        detail_ok = execute_eight_node_pipeline(db, grv=g_ok, correlation_id="cid-tool-ok")

        assert g_ok.status == GrievanceStatus.ASSIGNED
        tool_types = {t["action_type"] for t in detail_ok["executed_tools"]}
        assert "AUTONOMOUS_ROUTE_AND_ASSIGN" in tool_types
        assert "DISPATCH_DEPARTMENT_WEBHOOK" in tool_types
        assert "SEND_WHATSAPP_STATUS_UPDATE" in tool_types
        assert len(detail_ok["work_orders"]) == 1
        assert detail_ok["work_orders"][0]["mock_mode"] is True
        assert detail_ok["work_orders"][0]["status"] == "MOCK_DISPATCHED"

        wa_notif = db.scalar(
            select(Notification).where(
                Notification.grievance_id == g_ok.id,
                Notification.channel == NotificationChannel.WHATSAPP,
            )
        )
        assert wa_notif is not None and wa_notif.status == "SIMULATED_SENT"

        # Sensitive C017 MUST NOT create any WorkOrder, webhook, or WhatsApp auto-dispatch!
        g_sens = db.scalar(select(Grievance).where(Grievance.public_reference == ref_sens))
        assert g_sens is not None
        detail_sens = execute_eight_node_pipeline(db, grv=g_sens, correlation_id="cid-tool-sens")
        assert g_sens.status == GrievanceStatus.SUBMITTED
        assert detail_sens["work_orders"] == []
        assert len(db.scalars(select(WorkOrder)).all()) == 1
        assert len(db.scalars(select(AiActionExecution)).all()) >= 4


def test_live_https_webhook_signature_and_manual_endpoint(
    tool_env, monkeypatch: pytest.MonkeyPatch
) -> None:
    client, session_factory = tool_env
    monkeypatch.setenv("WORKFLOW_WEBHOOK_URL", "https://hooks.example.org/n8n-janmitra")
    monkeypatch.setenv("WEBHOOK_SIGNING_SECRET", "test-hmac-secret")
    get_settings.cache_clear()

    ref = _submit_guest(
        client, category_id="C003", title="Water leak near stand", key="tool-live"
    )
    email = "main-tool@gov.invalid"
    _seed_user(session_factory, email, RoleCode.DEVELOPER_MAIN_ADMIN)

    clear_mock_outbox()
    client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "StrongPass#2026", "door": "staff"},
    )
    sent = [m for m in get_mock_outbox() if m.to_email == email]
    otp = re.search(r"\b(\d{6})\b", sent[-1].body_text).group(1)  # type: ignore[union-attr]
    v_res = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )
    csrf = v_res.json()["data"]["csrf_token"]

    with patch(
        "app.services.tool_dispatch_service._send_live_https_webhook",
        return_value=(True, 200, None),
    ) as mock_send:
        res = client.post(
            f"/api/v1/grievances/{ref}/work-order",
            headers={"X-CSRF-Token": csrf},
        )
        assert res.status_code == 200
        assert res.json()["data"]["mock_mode"] is False
        assert res.json()["data"]["status"] == "DISPATCHED"
        assert mock_send.called

    det = client.get(f"/api/v1/officer/grievances/{ref}")
    assert det.status_code == 200
    assert len(det.json()["data"]["work_orders"]) == 1
