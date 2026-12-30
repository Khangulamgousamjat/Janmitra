import re
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.governance import AuditEvent, DataAccessEvent, SecurityEvent
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.reference import Category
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
def p12_env():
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


def test_main_admin_governance_tamper_guards_policy_and_tech_ops(p12_env) -> None:
    client, session_factory = p12_env
    _mk_staff(session_factory, "state@gov.invalid", RoleCode.STATE_ADMIN)
    main_id = _mk_staff(session_factory, "main@gov.invalid", RoleCode.DEVELOPER_MAIN_ADMIN)

    # State admin strictly BLOCKED (403) from /admin/main/*
    _login_staff(client, "state@gov.invalid")
    assert client.get("/api/v1/admin/main/overview").status_code == 403
    assert client.get("/api/v1/admin/main/tech/health").status_code == 403

    # Developer Main Admin access
    csrf = _login_staff(client, "main@gov.invalid")
    ov = client.get("/api/v1/admin/main/overview")
    assert ov.status_code == 200
    assert ov.json()["data"]["kpis"]["categories"] == 30

    # SA-02: Create managed state_admin user, change role & block; cannot self-block!
    assert (
        client.patch(
            f"/api/v1/admin/main/users/{main_id}/status",
            headers=csrf,
            json={"account_status": "BLOCKED", "reason": "Self block test"},
        ).status_code
        == 403
    )
    created = client.post(
        "/api/v1/admin/main/users",
        headers=csrf,
        json={
            "display_name": "Test District Lead",
            "email": "lead.p12@gov.invalid",
            "password": "StrongPassword1!",
            "role_code": "district_municipal_admin",
            "is_lead": True,
        },
    )
    assert created.status_code == 201
    uid = created.json()["data"]["id"]
    assert (
        client.patch(
            f"/api/v1/admin/main/users/{uid}/role",
            headers=csrf,
            json={"role_code": "state_admin", "reason": "Promoted for statewide coverage"},
        ).status_code
        == 200
    )
    assert client.get(f"/api/v1/admin/main/users/{uid}/history").status_code == 200
    state_users = client.get("/api/v1/admin/main/users?role=state_admin")
    assert state_users.status_code == 200
    assert all(u["role_code"] == "state_admin" for u in state_users.json()["data"]["items"])
    assert any(u["id"] == uid for u in state_users.json()["data"]["items"])

    # SA-03: Block self-override & main-only perm escalation; allow legitimate override
    assert (
        client.post(
            "/api/v1/admin/main/rbac/overrides",
            headers=csrf,
            json={
                "user_id": main_id,
                "permission_code": "audit.read",
                "granted": True,
                "reason": "Self escalation test",
            },
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/admin/main/rbac/overrides",
            headers=csrf,
            json={
                "user_id": uid,
                "permission_code": "platform.ops.manage",
                "granted": True,
                "reason": "Privilege escalation test",
            },
        ).status_code
        == 403
    )
    ovr = client.post(
        "/api/v1/admin/main/rbac/overrides",
        headers=csrf,
        json={
            "user_id": uid,
            "permission_code": "portal.assets.manage",
            "granted": True,
            "reason": "Temporary brand review delegation",
        },
    )
    assert ovr.status_code == 201
    assert (
        client.delete(
            f"/api/v1/admin/main/rbac/overrides/{ovr.json()['data']['id']}",
            headers=csrf,
        ).status_code
        == 200
    )
    with session_factory() as db:
        rm_ev = db.scalar(select(AuditEvent).where(AuditEvent.action == "RBAC_OVERRIDE_REMOVED"))
        assert rm_ev is not None
        assert rm_ev.before_json["permission_code"] == "portal.assets.manage"

    # SA-04: Block weakening sensitive category C017; allow safe portal leadership update
    with session_factory() as db:
        c017 = db.scalar(select(Category).where(Category.source_category_id == "C017"))
        assert c017 is not None
        c017_id = str(c017.id)
    assert (
        client.post(
            f"/api/v1/admin/main/categories/{c017_id}/policy-version",
            headers=csrf,
            json={
                "sla_days": 7,
                "sensitive": False,
                "identity_hiding": False,
                "default_priority": "LOW",
                "auto_resolution_allowed": True,
                "reason": "Attempt to weaken sensitive category",
            },
        ).status_code
        == 403
    )
    assert (
        client.patch(
            "/api/v1/admin/main/leadership/pm_india",
            headers=csrf,
            json={"portrait_asset_path": "javascript:alert(1)"},
        ).status_code
        == 422
    )
    assert (
        client.patch(
            "/api/v1/admin/main/leadership/pm_india",
            headers=csrf,
            json={"leader_name": "   "},
        ).status_code
        == 422
    )
    assert (
        client.patch(
            "/api/v1/admin/main/leadership/pm_india",
            headers=csrf,
            json={"leader_name": "Updated Hon. PM Placeholder"},
        ).status_code
        == 200
    )
    assert (
        client.patch(
            "/api/v1/admin/main/portal-assets/red_fort_banner",
            headers=csrf,
            json={"asset_path": "javascript:alert(1)"},
        ).status_code
        == 422
    )
    assert (
        client.patch(
            "/api/v1/admin/main/portal-assets/red_fort_banner",
            headers=csrf,
            json={"alt_text_en": "Red Fort New Delhi Banner", "authorised_for_prod": True},
        ).status_code
        == 200
    )

    # SA-05: Audit read logs DataAccessEvent; CSV export works; DELETE strictly blocked & audited
    assert client.get("/api/v1/admin/main/audit-logs").status_code == 200
    assert client.get("/api/v1/admin/main/security-logs").status_code == 200
    csv_res = client.get("/api/v1/admin/main/audit-logs/export")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]

    assert client.delete("/api/v1/admin/main/audit-logs", headers=csrf).status_code == 403
    assert client.delete("/api/v1/admin/main/grievances/fake-id", headers=csrf).status_code == 403

    with session_factory() as db:
        assert db.scalar(select(DataAccessEvent).limit(1)) is not None
        assert db.scalar(select(AuditEvent).where(AuditEvent.action == "AUDIT_LOGS_EXPORTED"))
        assert db.scalar(
            select(SecurityEvent).where(SecurityEvent.event_type == "TAMPER_ATTEMPT_BLOCKED")
        )

    # DEV-01..06: Tech health reports unset Langfuse honestly; vector reindex & incident log work
    th = client.get("/api/v1/admin/main/tech/health")
    assert th.status_code == 200
    assert th.json()["data"]["observability_configured"] is False
    assert th.json()["data"]["observability_message"] == "Observability not configured"
    assert client.post("/api/v1/admin/main/tech/vector-reindex", headers=csrf).status_code == 200
    assert (
        client.post(
            "/api/v1/admin/main/tech/incidents",
            headers=csrf,
            json={
                "title": "    ",
                "severity": "INFO",
                "summary": "     ",
            },
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/admin/main/tech/incidents",
            headers=csrf,
            json={
                "title": "Demo latency check",
                "severity": "INFO",
                "summary": "Verified local SQLite ping under 5 ms.",
                "cert_in_reported": False,
            },
        ).status_code
        == 201
    )
