"""Tests for 02 Safety & Policy Enforcement — Grievance Category Master Gatekeeper."""

import uuid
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
from app.core.errors import AppError
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, GrievanceStatus, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.governance import AuditEvent, DataAccessEvent
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.reference import Category, CategoryPolicyVersion
from app.services.workflow_service import apply_staff_action

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


@pytest.fixture()
def gate_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("MALWARE_SCAN_MODE", "mock_dev")
    monkeypatch.setenv("STORAGE_LOCAL_ROOT", str(tmp_path / "private_uploads"))
    monkeypatch.setenv("AI_AUTONOMOUS_ACTIONS_ENABLED", "true")
    monkeypatch.setenv("AI_AUTONOMOUS_MIN_CONFIDENCE", "0.85")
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


def _create_guest_grv(
    client: TestClient, *, title: str, description: str, category_id: str, idem_key: str
) -> str:
    d_res = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": "gate@example.com",
            "guest_mobile": "9876543210",
            "payload": {"title": title, "description": description},
        },
    )
    assert d_res.status_code == 201
    draft_id = d_res.json()["data"]["id"]
    token = d_res.json()["data"]["guest_draft_token"]
    s_res = client.post(
        "/api/v1/grievances",
        headers={"Idempotency-Key": idem_key, "X-Guest-Draft-Token": token},
        json={
            "draft_id": draft_id,
            "title": title,
            "description": description,
            "language": "en",
            "category_id": category_id,
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert s_res.status_code == 201
    return s_res.json()["data"]["public_reference"]


def _seed_user(session_factory, email: str, role_code: RoleCode) -> uuid.UUID:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        assert role is not None
        u = User(
            display_name=f"User {role_code.value}",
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
        return u.id


def test_master_sheet_locks_all_five_sensitive_categories(gate_env) -> None:
    _, session_factory = gate_env
    with session_factory() as db:
        cats = db.scalars(select(Category)).all()
        assert len(cats) == 30
        sensitive_codes: set[str] = set()
        for c in cats:
            pol = db.scalar(
                select(CategoryPolicyVersion).where(
                    CategoryPolicyVersion.category_id == c.id,
                    CategoryPolicyVersion.effective_to.is_(None),
                )
            )
            assert pol is not None
            if pol.sensitive:
                sensitive_codes.add(c.source_category_id)
                assert pol.identity_hiding is True
                assert pol.auto_resolution_allowed is False
        assert sensitive_codes == {"C010", "C017", "C018", "C026", "C030"}


def test_confidence_threshold_forces_human_review_gate(gate_env) -> None:
    client, session_factory = gate_env
    ref = _create_guest_grv(
        client,
        title="Minor park bench paint faded",
        description="A park bench needs fresh paint in public garden area.",
        category_id="C016",
        idem_key="idem-gate-lowconf",
    )
    mock_llm = (
        {
            "category_id": "C016",
            "confidence": 0.52,
            "summary": "Park bench needs painting.",
            "rationale": "Low confidence match.",
        },
        "gemini",
        "gemini-2.5-flash",
    )
    with (
        patch("app.agents.pipeline.generate_structured_json", return_value=mock_llm),
        session_factory() as db,
    ):
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
        assert grv is not None
        detail = execute_eight_node_pipeline(db, grv=grv, correlation_id="cid-lowconf")
        assert detail["policy_gate"]["human_review_required"] is True
        assert detail["policy_gate"]["confidence_passed"] is False
        assert "POL-LOW-CONFIDENCE-HITL" in detail["policy_gate"]["rule_ids"]
        assert detail["autonomous_action_outcome"] == "PROPOSED_SAFE"
        assert grv.status == GrievanceStatus.SUBMITTED


def test_llm_reclassification_cannot_bypass_persisted_sensitive_flags(gate_env) -> None:
    client, session_factory = gate_env
    ref = _create_guest_grv(
        client,
        title="Urgent women safety harassment report",
        description="Repeated harassment near hostel lane requiring confidential protection.",
        category_id="C017",
        idem_key="idem-gate-reclass",
    )
    # Malicious/confused LLM tries to reclassify C017 as non-sensitive C001 at 99% confidence!
    mock_llm = (
        {
            "category_id": "C001",
            "confidence": 0.99,
            "summary": "Attempted reclassification.",
            "rationale": "Should never override persisted DB sensitive flag.",
        },
        "gemini",
        "gemini-2.5-flash",
    )
    with (
        patch("app.agents.pipeline.generate_structured_json", return_value=mock_llm),
        session_factory() as db,
    ):
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
        assert grv is not None
        assert grv.sensitive is True
        assert grv.identity_hiding is True
        detail = execute_eight_node_pipeline(db, grv=grv, correlation_id="cid-reclass")
        gate = detail["policy_gate"]
        assert gate["sensitive"] is True
        assert gate["identity_hiding"] is True
        assert gate["auto_close_blocked"] is True
        assert gate["decision"] == "SENSITIVE_NEVER_AUTO_CLOSE"
        assert "POL-GRIEVANCE-FLAG-SENSITIVE" in gate["rule_ids"]
        assert "POL-IDENTITY-HIDE-ACTIVE" in gate["rule_ids"]
        assert detail["autonomous_action_outcome"] == "PROPOSED_SAFE"
        assert grv.status == GrievanceStatus.SUBMITTED


def test_sensitive_case_cannot_be_fast_closed_and_logs_audit(gate_env) -> None:
    client, session_factory = gate_env
    ref = _create_guest_grv(
        client,
        title="Child safety concern near school",
        description="Unsafe condition affecting children near primary school entrance.",
        category_id="C018",
        idem_key="idem-gate-noclose",
    )
    admin_id = _seed_user(
        session_factory,
        "worker-gate@gov.invalid",
        RoleCode.DISTRICT_MUNICIPAL_ADMIN,
    )
    with session_factory() as db:
        admin = db.get(User, admin_id)
        assert admin is not None
        with pytest.raises(AppError) as exc_info:
            apply_staff_action(
                db,
                raw_ref=ref,
                actor_user=admin,
                actor_role=RoleCode.DISTRICT_MUNICIPAL_ADMIN,
                actor_permissions=["grievance.verify.completion"],
                action="CLOSE",
                reason="Attempting fast close on sensitive case",
                expected_version=1,
                require_verification=True,
                correlation_id="cid-noclose",
            )
        assert exc_info.value.status_code == 403
        blocked_ev = db.scalar(
            select(AuditEvent).where(AuditEvent.action == "SENSITIVE_AUTO_CLOSE_BLOCKED")
        )
        assert blocked_ev is not None
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == ref))
        assert grv is not None and grv.status == GrievanceStatus.SUBMITTED


def test_main_admin_blocks_disabling_identity_hiding_and_exposes_summary(gate_env) -> None:
    client, session_factory = gate_env
    # File confidential C030 grievance as Guest before logging in as Main Admin
    ref = _create_guest_grv(
        client,
        title="Confidential medical access issue",
        description="Privacy-sensitive complaint at clinic.",
        category_id="C030",
        idem_key="idem-gate-shield",
    )

    main_email = "main-gate@gov.invalid"
    _seed_user(session_factory, main_email, RoleCode.DEVELOPER_MAIN_ADMIN)

    # Authenticate Main Admin with mandatory Email OTP
    import re

    from app.services.email_service import clear_mock_outbox, get_mock_outbox

    clear_mock_outbox()
    l_res = client.post(
        "/api/v1/auth/login",
        json={"identifier": main_email, "password": "StrongPass#2026", "door": "staff"},
    )
    assert l_res.status_code == 202
    sent = [m for m in get_mock_outbox() if m.to_email == main_email]
    assert sent
    match = re.search(r"\b(\d{6})\b", sent[-1].body_text)
    assert match is not None
    v_res = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": main_email, "purpose": "STAFF_LOGIN_MFA", "otp": match.group(1)},
    )
    assert v_res.status_code == 200
    csrf = v_res.json()["data"]["csrf_token"]

    cfg_res = client.get("/api/v1/admin/main/config")
    assert cfg_res.status_code == 200
    summary = cfg_res.json()["data"]["master_sheet_summary"]
    assert summary["total_categories"] == 30
    assert summary["sensitive_categories"] == 5
    assert summary["identity_hiding_categories"] == 5
    assert summary["sensitive_auto_close_blocked"] is True

    # Lookup C017 UUID and attempt to weaken identity_hiding -> 403!
    c017 = next(
        c for c in cfg_res.json()["data"]["categories"] if c["source_category_id"] == "C017"
    )
    bad = client.post(
        f"/api/v1/admin/main/categories/{c017['id']}/policy-version",
        headers={"X-CSRF-Token": csrf},
        json={
            "sla_days": 1,
            "default_priority": "CRITICAL",
            "sensitive": True,
            "identity_hiding": False,
            "auto_resolution_allowed": False,
            "reason": "Attempting to disable identity hiding",
        },
    )
    assert bad.status_code == 403

    # Also verify officer detail exposes identity_shield + logs DataAccessEvent
    det = client.get(f"/api/v1/officer/grievances/{ref}")
    assert det.status_code == 200
    assert det.json()["data"]["identity_shield"]["protected"] is True
    assert det.json()["data"]["policy_gate"]["auto_close_blocked"] is True
    with session_factory() as db:
        assert db.scalar(select(DataAccessEvent)) is not None
