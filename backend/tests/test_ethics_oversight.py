"""Tests for Section F: Human Oversight & Responsible AI (Rules 01-04)."""

import re
from pathlib import Path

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
from app.db.enums import AccountStatus, ActorType, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.governance import AuditEvent
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.services.email_service import clear_mock_outbox, get_mock_outbox
from app.services.workflow_service import assert_ai_never_rejects_or_decides_liability

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


@pytest.fixture()
def ethics_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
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


def _submit_guest(client: TestClient, idem: str, cat: str, title: str, desc: str) -> str:
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": "ethics@example.com",
            "guest_mobile": "9876543210",
            "payload": {"title": title, "description": desc},
        },
    )
    s = client.post(
        "/api/v1/grievances",
        headers={
            "Idempotency-Key": idem,
            "X-Guest-Draft-Token": d.json()["data"]["guest_draft_token"],
        },
        json={
            "draft_id": d.json()["data"]["id"],
            "title": title,
            "description": desc,
            "language": "en",
            "category_id": cat,
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert s.status_code == 201
    return s.json()["data"]["public_reference"]


def test_rules_01_to_04_ethics_gates_holistic_priority_and_explainability(ethics_env) -> None:
    client, session_factory = ethics_env

    # Rule 01: Legal liability complaint on a NON-sensitive category (C001) MUST still
    # be locked to human review w/ LEGAL_LIABILITY_HUMAN_ONLY + ethics rules!
    ref_liab = _submit_guest(
        client,
        "idem-eth-liab",
        "C001",
        "Who is legally liable for water pipe burst",
        "Negligent contractor guilty of criminal fault; urgent hazard near school.",
    )
    # Rule 02: High-severity / community-wide complaint vs localized low-severity complaint
    ref_minor = _submit_guest(
        client,
        "idem-eth-minor",
        "C001",
        "Single tap drip",
        "Minor drip noticed in backyard pipe.",
    )

    with session_factory() as db:
        g_liab = db.scalar(select(Grievance).where(Grievance.public_reference == ref_liab))
        g_minor = db.scalar(select(Grievance).where(Grievance.public_reference == ref_minor))
        assert g_liab is not None and g_minor is not None

        det_liab = execute_eight_node_pipeline(db, grv=g_liab, correlation_id="cid-eth-1")
        det_minor = execute_eight_node_pipeline(db, grv=g_minor, correlation_id="cid-eth-2")

        # Rule 01 checks
        pg = det_liab["policy_gate"]
        assert pg["decision"] == "LEGAL_LIABILITY_HUMAN_ONLY"
        assert pg["human_review_required"] is True
        assert pg["ethics_guardrails"]["auto_reject_forbidden"] is True
        assert pg["ethics_guardrails"]["legal_liability_forbidden"] is True
        assert pg["ethics_guardrails"]["liability_cue_detected"] is True
        assert "POL-LEGAL-LIABILITY-HUMAN-ONLY" in pg["rule_ids"]
        assert "ETHICS-NO-AUTO-REJECT" in pg["rule_ids"]
        assert "ETHICS-NO-LEGAL-LIABILITY" in pg["rule_ids"]
        assert g_liab.status.value != "REJECTED"
        assert g_liab.status.value != "CLOSED"

        # Rule 02 checks: Holistic Priority (0% raw volume weight!)
        hp_liab = det_liab["holistic_priority"]
        hp_minor = det_minor["holistic_priority"]
        assert hp_liab["weights"]["raw_volume"] == 0.0
        assert hp_liab["score"] > hp_minor["score"]
        assert hp_liab["affected_population_score"] > hp_minor["affected_population_score"]

        # Rule 04 checks: Never claim verified facts
        assert det_liab["is_verified_fact"] is False
        assert det_liab["advisory_only"] is True
        assert "NOT verified facts" in det_liab["verification_disclaimer"]

        # Rule 01 hard workflow block: AI_SYSTEM cannot REJECT, CLOSE, RESOLVE or decide liability
        for blocked_act in ("REJECT", "CLOSE", "RESOLVE", "LIABILITY_DETERMINATION"):
            with pytest.raises(AppError) as exc_info:
                assert_ai_never_rejects_or_decides_liability(
                    db,
                    actor_type=ActorType.AI_SYSTEM,
                    action=blocked_act,
                    entity_id=str(g_liab.id),
                    correlation_id="cid-block-test",
                )
            assert exc_info.value.status_code == 403
        denied_ev = db.scalars(
            select(AuditEvent).where(AuditEvent.action == "AI_ETHICS_ACTION_BLOCKED")
        ).all()
        assert len(denied_ev) == 4

    # Rule 03: Verify Queue & Officer Detail expose full explainability + non-verified labels
    email = "ethics-admin@gov.invalid"
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.DEVELOPER_MAIN_ADMIN))
        assert role is not None
        u = User(
            display_name="Ethics Admin",
            email_normalized=email,
            password_hash=hash_password("StrongPass1!"),
            account_status=AccountStatus.ACTIVE,
        )
        db.add(u)
        db.flush()
        db.add(
            AuthIdentity(
                user_id=u.id, provider=AuthProvider.EMAIL_PASSWORD, provider_subject=email
            )
        )
        db.add(UserRoleAssignment(user_id=u.id, role_id=role.id, status="ACTIVE"))
        db.commit()

    clear_mock_outbox()
    client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "StrongPass1!", "door": "staff"},
    )
    sent = [m for m in get_mock_outbox() if m.to_email == email]
    otp = re.search(r"\b(\d{6})\b", sent[-1].body_text).group(1)  # type: ignore[union-attr]
    client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )

    q_res = client.get("/api/v1/officer/queue")
    assert q_res.status_code == 200
    row = next(it for it in q_res.json()["data"]["items"] if it["public_reference"] == ref_liab)
    assert row["holistic_priority_score"] > 0
    assert row["is_verified_fact"] is False
    assert "ETHICS-NO-AUTO-REJECT" in row["policy_rule_refs"]

    det_res = client.get(f"/api/v1/officer/grievances/{ref_liab}")
    assert det_res.status_code == 200
    adv = det_res.json()["data"]["ai_advisory"]
    assert adv["is_verified_fact"] is False
    assert adv["explainability"]["exact_policy_rules"]
    assert "NOT verified facts" in adv["verification_disclaimer"]
