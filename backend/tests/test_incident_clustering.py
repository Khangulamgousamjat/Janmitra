"""Tests for 04 Duplicate Detection & Root Incident Grouping (Zero Silent Drops)."""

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
from app.models.ai import DuplicateCandidate, IncidentGrievanceLink, IncidentGroup
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.workflow import Notification
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


@pytest.fixture()
def inc_env(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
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


def _submit_guest(
    client: TestClient, *, title: str, desc: str, lat: float, lng: float, key: str
) -> str:
    d = client.post(
        "/api/v1/grievances/drafts",
        json={
            "submission_mode": "GUEST",
            "locale": "en",
            "guest_email": f"{key}@example.com",
            "guest_mobile": "9876543210",
            "payload": {"title": title, "description": desc},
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
            "description": desc,
            "language": "en",
            "category_id": "C003",
            "latitude": lat,
            "longitude": lng,
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert s.status_code == 201
    return s.json()["data"]["public_reference"]


def test_cluster_link_preserve_ids_and_fan_out_notifications(inc_env) -> None:
    client, session_factory = inc_env

    ref_1 = _submit_guest(
        client,
        title="Major water pipe burst near market",
        desc="Clean drinking water leaking heavily near market chowk since morning.",
        lat=19.1660,
        lng=77.3190,
        key="inc-g1",
    )
    ref_2 = _submit_guest(
        client,
        title="Water pipeline leakage at market chowk",
        desc="Same drinking water pipe leaking on road near market chowk.",
        lat=19.1665,
        lng=77.3192,
        key="inc-g2",
    )

    with (
        patch(
            "app.agents.pipeline.generate_embedding",
            return_value=([0.95, 0.05, 0.0], "gemini:text-embedding-004"),
        ),
        session_factory() as db,
    ):
        g1 = db.scalar(select(Grievance).where(Grievance.public_reference == ref_1))
        g2 = db.scalar(select(Grievance).where(Grievance.public_reference == ref_2))
        assert g1 is not None and g2 is not None
        execute_eight_node_pipeline(db, grv=g1, correlation_id="cid-inc-1")
        execute_eight_node_pipeline(db, grv=g2, correlation_id="cid-inc-2")
        cand = db.scalar(select(DuplicateCandidate))
        assert cand is not None
        cand_id = str(cand.id)

    # Seed & login Main Admin
    email = "inc-admin@gov.invalid"
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == RoleCode.DEVELOPER_MAIN_ADMIN))
        assert role is not None
        u = User(
            display_name="Incident Admin",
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
    v_res = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )
    csrf = v_res.json()["data"]["csrf_token"]

    # Enriched duplicate list includes geo_score & temporal_score
    d_list = client.get("/api/v1/officer/duplicate-candidates")
    assert d_list.status_code == 200
    assert d_list.json()["data"]["items"][0]["geo_score"] == 1.0
    assert d_list.json()["data"]["items"][0]["temporal_score"] == 1.0

    # Link into root IncidentGroup -> preserves BOTH GRV IDs + notifies BOTH citizens!
    lnk = client.post(
        f"/api/v1/officer/duplicate-candidates/{cand_id}/link-incident",
        headers={"X-CSRF-Token": csrf},
    )
    assert lnk.status_code == 200
    inc_ref = lnk.json()["data"]["incident_reference"]
    assert inc_ref.startswith("INC-")
    assert set(lnk.json()["data"]["linked_public_references"]) == {ref_1, ref_2}

    # Both public IDs still track independently!
    assert client.get(f"/api/v1/grievances/{ref_1}/public-status").status_code == 200
    assert client.get(f"/api/v1/grievances/{ref_2}/public-status").status_code == 200

    # Incident list + detail show root incident membership
    inc_list = client.get("/api/v1/officer/incidents")
    assert inc_list.status_code == 200
    assert inc_list.json()["data"]["items"][0]["linked_count"] == 2
    det = client.get(f"/api/v1/officer/grievances/{ref_2}")
    assert det.json()["data"]["incident_group"]["incident_reference"] == inc_ref

    # Broadcast update reaches BOTH citizens individually
    bcast = client.post(
        f"/api/v1/officer/incidents/{inc_ref}/notify",
        headers={"X-CSRF-Token": csrf},
        json={"message": "Water repair crew dispatched to market chowk."},
    )
    assert bcast.status_code == 200
    assert bcast.json()["data"]["notified_count"] == 2

    # Updating status on g1 notifies sibling g2 (zero silent drops!)
    act = client.post(
        f"/api/v1/grievances/{ref_1}/actions",
        headers={"X-CSRF-Token": csrf},
        json={
            "action": "START_REVIEW",
            "reason": "Inspecting main valve",
            "expected_version": 1,
        },
    )
    assert act.status_code == 200

    with session_factory() as db:
        assert len(db.scalars(select(IncidentGroup)).all()) == 1
        assert len(db.scalars(select(IncidentGrievanceLink)).all()) == 2
        ev_types = {n.event_type for n in db.scalars(select(Notification)).all()}
        assert "INCIDENT_GROUP_LINKED" in ev_types
        assert "INCIDENT_BROADCAST_UPDATE" in ev_types
        assert "INCIDENT_SIBLING_UPDATED" in ev_types
