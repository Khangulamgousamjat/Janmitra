import re
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, GrievanceStatus, RoleCode, SubmissionMode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.identity import Session as DbSession
from app.models.reference import CategoryPolicyVersion
from app.models.workflow import Escalation
from app.services.email_service import clear_mock_outbox, get_mock_outbox

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def p11_env():
    clear_mock_outbox()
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
    clear_mock_outbox()


def _mk_staff(session_factory, email: str, role_code: RoleCode) -> str:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        u = User(
            display_name=email.split("@")[0],
            email_normalized=email,
            password_hash=hash_password("StaffPass1!"),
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
        return str(u.id)


def _login_staff(client: TestClient, email: str) -> dict[str, str]:
    client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "StaffPass1!", "door": "staff"},
    )
    s2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": _extract_otp(email)},
    )
    return {"X-CSRF-Token": s2.json()["data"]["csrf_token"]}


def test_state_admin_ticker_crud_local_admin_boundary_and_rbac(p11_env) -> None:
    client, session_factory = p11_env
    _mk_staff(session_factory, "local@gov.invalid", RoleCode.DISTRICT_MUNICIPAL_ADMIN)
    _mk_staff(session_factory, "state@gov.invalid", RoleCode.STATE_ADMIN)
    main_id = _mk_staff(session_factory, "main@gov.invalid", RoleCode.DEVELOPER_MAIN_ADMIN)

    # Local admin BLOCKED (403) from state overview & ticker management (APR-050!)
    local_csrf = _login_staff(client, "local@gov.invalid")
    assert client.get("/api/v1/admin/state/overview").status_code == 403
    assert client.get("/api/v1/admin/announcements").status_code == 403
    assert (
        client.post(
            "/api/v1/admin/announcements",
            headers=local_csrf,
            json={"message_en": "Unauthorized ticker attempt"},
        ).status_code
        == 403
    )

    # State admin accesses statewide overview & creates ticker (blocks javascript: URLs!)
    state_csrf = _login_staff(client, "state@gov.invalid")
    assert client.get("/api/v1/admin/state/overview").status_code == 200
    assert (
        client.post(
            "/api/v1/admin/announcements",
            headers=state_csrf,
            json={"message_en": "Bad link test", "link_url": "javascript:alert(1)"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/admin/announcements",
            headers=state_csrf,
            json={"message_en": "     "},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/admin/announcements",
            headers=state_csrf,
            json={"message_en": "Empty https host", "link_url": "https://"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/admin/announcements",
            headers=state_csrf,
            json={"message_en": "Control char path", "link_url": "/\n/evil"},
        ).status_code
        == 422
    )
    created = client.post(
        "/api/v1/admin/announcements",
        headers=state_csrf,
        json={
            "message_en": "Water camp tomorrow 10 AM.",
            "message_mr": "उद्या सकाळी 10 वाजता पाणी शिबिर.",
            "link_url": "/help",
            "is_pinned": True,
        },
    )
    assert created.status_code == 201
    ann_id = created.json()["data"]["id"]

    # Optimistic lock conflict & whitespace-only rejection on announcement edit
    assert (
        client.patch(
            f"/api/v1/admin/announcements/{ann_id}",
            headers=state_csrf,
            json={"message_en": "     ", "expected_version": 1},
        ).status_code
        == 422
    )
    assert (
        client.patch(
            f"/api/v1/admin/announcements/{ann_id}",
            headers=state_csrf,
            json={"is_active": False, "expected_version": 99},
        ).status_code
        == 409
    )
    assert (
        client.patch(
            f"/api/v1/admin/announcements/{ann_id}",
            headers=state_csrf,
            json={"is_active": False, "expected_version": 1},
        ).status_code
        == 200
    )
    assert (
        client.delete(f"/api/v1/admin/announcements/{ann_id}", headers=state_csrf).status_code
        == 200
    )

    # State admin creates a local admin lead account, sees is_lead=True, blocks & revokes sessions
    new_local = client.post(
        "/api/v1/admin/state/local-admins",
        headers=state_csrf,
        json={
            "display_name": "Nanded Lead Admin",
            "email": "nanded.lead@gov.invalid",
            "password": "StrongPassword1!",
            "is_lead": True,
        },
    )
    assert new_local.status_code == 201
    lid = new_local.json()["data"]["id"]
    listed = client.get("/api/v1/admin/state/local-admins")
    assert listed.status_code == 200
    match = [u for u in listed.json()["data"]["items"] if u["id"] == lid]
    assert match and match[0]["is_lead"] is True

    with session_factory() as db:
        db.add(
            DbSession(
                user_id=uuid.UUID(lid),
                refresh_token_hash="hash_active_local",
                device_label="Test Device",
                expires_at=datetime.now(UTC) + timedelta(days=1),
            )
        )
        db.commit()

    assert (
        client.patch(
            f"/api/v1/admin/state/local-admins/{lid}/status",
            headers=state_csrf,
            json={"account_status": "BLOCKED"},
        ).status_code
        == 200
    )
    with session_factory() as db:
        sess = db.scalar(select(DbSession).where(DbSession.user_id == uuid.UUID(lid)))
        assert sess is not None and sess.revoked_at is not None

    # Escalation acknowledge succeeds once, then rejects duplicate acknowledge with 409
    with session_factory() as db:
        policy_ver = db.scalar(select(CategoryPolicyVersion).limit(1))
        assert policy_ver is not None
        grv = Grievance(
            public_reference="JM-2026-ESC01",
            submission_mode=SubmissionMode.GUEST,
            title="Water pipe burst",
            description_original="Water pipe burst.",
            description_language="en",
            policy_version_id=policy_ver.id,
            status=GrievanceStatus.ASSIGNED,
        )
        db.add(grv)
        db.flush()
        esc = Escalation(
            grievance_id=grv.id,
            escalation_type="SLA_BREACH",
            from_scope="local",
            to_scope="state",
            trigger_rule="SLA_OVERDUE",
            status="OPEN",
        )
        db.add(esc)
        db.commit()
        esc_id = str(esc.id)

    ov_after = client.get("/api/v1/admin/state/overview")
    assert ov_after.status_code == 200
    assert ov_after.json()["data"]["kpis"]["total_grievances"] == 1
    assert ov_after.json()["data"]["kpis"]["open_escalations"] == 1
    assert len(ov_after.json()["data"]["by_area"]) == 1
    assert len(ov_after.json()["data"]["by_department"]) == 1

    esc_list = client.get("/api/v1/admin/state/escalations")
    assert esc_list.status_code == 200
    assert esc_list.json()["data"]["items"][0]["grievance_public_reference"] == "JM-2026-ESC01"

    assert (
        client.post(
            f"/api/v1/admin/state/escalations/{esc_id}/acknowledge",
            headers=state_csrf,
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/admin/state/escalations/{esc_id}/acknowledge",
            headers=state_csrf,
        ).status_code
        == 409
    )

    # Hard RBAC boundary: State Admin CANNOT touch Developer Main Admin!
    assert (
        client.patch(
            f"/api/v1/admin/state/local-admins/{main_id}/status",
            headers=state_csrf,
            json={"account_status": "BLOCKED"},
        ).status_code
        == 403
    )
