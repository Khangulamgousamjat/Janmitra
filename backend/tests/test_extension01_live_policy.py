"""Extension 01 (HackFusion 4.0): End-to-End Live Policy & Schema Change Tests.

Covers:
1. Open Nanded pothole case (C001) filed under V1 (D001, 5d SLA)
2. Live promotion V1 -> V2 (no restart): same case ID, dept D001 -> D021, deadline
   counted strictly from original submitted_at (+4d), asks ONLY for missing landmark
3. Double-applying V2 is strictly idempotent (ALREADY_APPLIED_NO_OP, 0 duplicate WorkOrders)
4. Citizen answers ONLY missing detail without restarting the case
5. Out-of-order promotion (V2 -> V4) blocked, keeping V2 active
6. All 4 invalid_V3 files rejected cleanly with exact reasons, keeping V2 active
7. New complaint submitted under V2 enforces dynamic required_fields & taluka local rules
8. Live promotion V2 -> V3 (adds C041-C050, evidence_mode, widens impact enum, C012/C020/C040 sensitive)
9. Live promotion V3 -> V4 (adds C051-C060, escalation_hours, tightens affected_sites 1..500 -> 1..100,
   flags existing answer 250 as invalid without restarting the case!)
10. Read-only 8,000-case batch verifier for V2, V3, and V4
"""

from __future__ import annotations

import re
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.base import Base
from app.db.enums import AccountStatus, AuthProvider, RoleCode
from app.db.seed.seed_runner import run_seed
from app.db.session import get_db
from app.main import create_app
from app.models.grievance import Grievance, GrievanceStatusHistory, SlaInstance
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.models.policy_live import (
    GrievanceDynamicAnswer,
    PolicyBundle,
    PolicyBundleRejection,
)
from app.models.workflow import WorkOrder
from app.services.email_service import clear_mock_outbox, get_mock_outbox

OLD_MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data" / "old data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def ext1_env():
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
        run_seed(db, OLD_MOCK_DATA_DIR)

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


def _create_user(session_factory, email: str, role_code: RoleCode) -> str:
    with session_factory() as db:
        role = db.scalar(select(Role).where(Role.code == role_code))
        u = User(
            display_name=email.split("@")[0],
            email_normalized=email,
            password_hash=hash_password("TestPass1!"),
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
    r1 = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "TestPass1!", "door": "staff"},
    )
    assert r1.status_code in (200, 202), r1.text
    otp = _extract_otp(email)
    r2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": otp},
    )
    assert r2.status_code == 200, r2.text
    csrf = r2.json()["data"]["csrf_token"]
    return {"X-CSRF-Token": csrf}


def _login_citizen(client: TestClient, email: str) -> dict[str, str]:
    r = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "TestPass1!", "door": "citizen"},
    )
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["data"]["csrf_token"]}


def _submit_case(
    client: TestClient,
    *,
    headers: dict[str, str],
    idem_key: str,
    category_id: str,
    taluka_code: str,
    title: str,
    description: str,
    landmark: str = "",
    dynamic_answers: dict | None = None,
):
    d = client.post(
        "/api/v1/grievances/drafts",
        headers=headers,
        json={"submission_mode": "REGISTERED_CITIZEN", "locale": "en", "payload": {}},
    )
    assert d.status_code == 201, d.text
    draft_id = d.json()["data"]["id"]
    payload = {
        "draft_id": draft_id,
        "title": title,
        "description": description,
        "language": "en",
        "category_id": category_id,
        "state_code": "IN-MH",
        "district_code": "IN-MH-NANDED",
        "taluka_code": taluka_code,
        "address": "Station Road",
        "landmark": landmark,
        "accuracy_accepted": True,
        "evidence_relevance_accepted": True,
        "consequences_accepted": True,
    }
    if dynamic_answers is not None:
        payload["dynamic_answers"] = dynamic_answers
    return client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": idem_key},
        json=payload,
    )


def test_extension01_full_v1_to_v4_lifecycle_and_safety(ext1_env):
    client, SessionFactory = ext1_env
    admin_email = "mainadmin.ext1@janmitra.local"
    cit_email = "citizen.ext1@janmitra.local"
    _create_user(SessionFactory, admin_email, RoleCode.DEVELOPER_MAIN_ADMIN)
    _create_user(SessionFactory, cit_email, RoleCode.CITIZEN)

    # 1. Citizen files a Nanded pothole (C001) under V1 (NO landmark yet)
    cit_headers = _login_citizen(client, cit_email)
    r_v1 = _submit_case(
        client,
        headers=cit_headers,
        idem_key="ext1-v1-pothole-001",
        category_id="C001",
        taluka_code="IN-MH-NANDED-NANDED",
        title="Deep pothole near bus depot",
        description="A deep pothole is damaging two-wheelers on the main road in Nanded.",
        landmark="",
    )
    assert r_v1.status_code == 201, r_v1.text
    case_ref = r_v1.json()["data"]["public_reference"]
    assert r_v1.json()["data"]["sla_days"] == 5
    assert r_v1.json()["data"]["active_policy_version"] == "V1"

    # Also file a C002 case with affected_sites=250 later under V2 to prove V4 tightening check
    # Backdate submitted_at by 1 day so we prove deadline counts from ORIGINAL submitted_at!
    original_submitted = datetime.now(UTC) - timedelta(days=1)
    with SessionFactory() as db:
        grv = db.scalar(select(Grievance).where(Grievance.public_reference == case_ref))
        assert grv is not None
        grv.submitted_at = original_submitted
        sla = db.scalar(select(SlaInstance).where(SlaInstance.grievance_id == grv.id))
        sla.started_at = original_submitted
        sla.resolution_due_at = original_submitted + timedelta(days=5)
        db.commit()

    # Logout citizen, login as Developer Main Admin
    client.post("/api/v1/auth/logout", headers=cit_headers)
    adm_headers = _login_staff(client, admin_email)

    # 2. Dry-run validate V2 -> verify C001 changes D001 -> D021, 5d -> 4d
    val_v2 = client.post(
        "/api/v1/policy/bundles/validate",
        headers=adm_headers,
        json={"version_tag": "V2", "record_rejection": False},
    )
    assert val_v2.status_code == 200, val_v2.text
    val_data = val_v2.json()["data"]
    assert val_data["valid"] is True
    assert val_data["diff_summary"]["new_categories_count"] == 10
    assert any(
        d["category_id"] == "C001" and d["from_department"] == "D001" and d["to_department"] == "D021"
        for d in val_data["diff_summary"]["department_changes"]
    )

    # 3. Apply V2 LIVE (no restart!)
    app_v2 = client.post(
        "/api/v1/policy/bundles/apply",
        headers=adm_headers,
        json={"version_tag": "V2", "notes": "Promote V2 live"},
    )
    assert app_v2.status_code == 200, app_v2.text
    app_v2_data = app_v2.json()["data"]
    assert app_v2_data["status"] == "APPLIED"
    assert app_v2_data["department_changes_on_open_cases"] == 1
    assert app_v2_data["work_orders_created"] == 1

    # Verify SAME case ID, new department D021, deadline = original_submitted + 4 days, asks ONLY landmark
    req_v2 = client.get(f"/api/v1/policy/grievances/{case_ref}/requirements", headers=adm_headers)
    assert req_v2.status_code == 200, req_v2.text
    rq = req_v2.json()["data"]
    assert rq["public_reference"] == case_ref
    assert rq["department_id"] == "D021"
    assert rq["department_name"] == "Road Inspection Cell"
    assert rq["sla_days"] == 4
    expected_due = original_submitted + timedelta(days=4)
    actual_due = datetime.fromisoformat(rq["resolution_due_at"])
    assert abs((actual_due - expected_due).total_seconds()) < 5
    assert [f["field_id"] for f in rq["missing_fields"]] == ["landmark"]
    wo_count_after_first = rq["work_order_count"]

    # 4. Double-apply V2 -> MUST be idempotent, ZERO duplicate WorkOrders or history entries!
    with SessionFactory() as db:
        hist_before = int(
            db.scalar(
                select(func.count(GrievanceStatusHistory.id))
                .join(Grievance, Grievance.id == GrievanceStatusHistory.grievance_id)
                .where(Grievance.public_reference == case_ref)
            )
            or 0
        )
    app_v2_dup = client.post(
        "/api/v1/policy/bundles/apply",
        headers=adm_headers,
        json={"version_tag": "V2"},
    )
    assert app_v2_dup.status_code == 200, app_v2_dup.text
    assert app_v2_dup.json()["data"]["status"] == "ALREADY_APPLIED_NO_OP"
    assert app_v2_dup.json()["data"]["work_orders_created"] == 0
    with SessionFactory() as db:
        wo_after = int(
            db.scalar(
                select(func.count(WorkOrder.id))
                .join(Grievance, Grievance.id == WorkOrder.grievance_id)
                .where(Grievance.public_reference == case_ref)
            )
            or 0
        )
        hist_after = int(
            db.scalar(
                select(func.count(GrievanceStatusHistory.id))
                .join(Grievance, Grievance.id == GrievanceStatusHistory.grievance_id)
                .where(Grievance.public_reference == case_ref)
            )
            or 0
        )
    assert wo_after == wo_count_after_first
    assert hist_after == hist_before

    # 5. Citizen answers ONLY landmark (no restart of case!)
    client.post("/api/v1/auth/logout", headers=adm_headers)
    cit_headers = _login_citizen(client, cit_email)
    ans_res = client.post(
        f"/api/v1/policy/grievances/{case_ref}/answers",
        headers=cit_headers,
        json={"answers": {"landmark": "Opposite Nanded Central Bus Stand"}},
    )
    assert ans_res.status_code == 200, ans_res.text
    assert ans_res.json()["data"]["missing_fields"] == []
    assert ans_res.json()["data"]["existing_answers"]["landmark"] == "Opposite Nanded Central Bus Stand"

    # 6. New complaint under V2 enforces dynamic fields & taluka local rule immediately!
    r_v2_missing = _submit_case(
        client,
        headers=cit_headers,
        idem_key="ext1-v2-missing-landmark",
        category_id="C001",
        taluka_code="IN-MH-NANDED-BHOKAR",
        title="Pothole on Bhokar main road",
        description="Severe pothole reported near school crossing in Bhokar taluka.",
        landmark="",
    )
    assert r_v2_missing.status_code == 422, r_v2_missing.text

    # Bhokar has a V2 local_rules override for C001: dept=D001, sla_days=3!
    r_v2_local = _submit_case(
        client,
        headers=cit_headers,
        idem_key="ext1-v2-local-bhokar",
        category_id="C001",
        taluka_code="IN-MH-NANDED-BHOKAR",
        title="Pothole on Bhokar main road",
        description="Severe pothole reported near school crossing in Bhokar taluka.",
        landmark="Near ZP School Gate",
    )
    assert r_v2_local.status_code == 201, r_v2_local.text
    assert r_v2_local.json()["data"]["rule_source"] == "LOCAL_RULE"
    assert r_v2_local.json()["data"]["sla_days"] == 3
    assert "Public Works" in r_v2_local.json()["data"]["department_name"]

    # File a C002 case with affected_sites=250 (valid in V2/V3 1..500, INVALID in V4 1..100!)
    r_c002 = _submit_case(
        client,
        headers=cit_headers,
        idem_key="ext1-v2-c002-250sites",
        category_id="C002",
        taluka_code="IN-MH-NANDED-NANDED",
        title="Damaged footpath tiles",
        description="Multiple stretches of footpath tiles are broken across the ward.",
        dynamic_answers={"affected_sites": 250},
    )
    assert r_c002.status_code == 201, r_c002.text
    c002_ref = r_c002.json()["data"]["public_reference"]

    # 7. Admin checks out-of-order rejection (V2 -> V4 blocked) + ALL 4 invalid_V3 rejections!
    client.post("/api/v1/auth/logout", headers=cit_headers)
    adm_headers = _login_staff(client, admin_email)

    bad_order = client.post(
        "/api/v1/policy/bundles/apply",
        headers=adm_headers,
        json={"version_tag": "V4"},
    )
    assert bad_order.status_code == 422
    assert "OUT_OF_ORDER_VERSION" in str(bad_order.json())

    for inv_file, expected_code in (
        ("duplicate_id.csv", "DUPLICATE_CATEGORY_ID"),
        ("unknown_department.csv", "UNKNOWN_DEPARTMENT"),
        ("unknown_field.csv", "UNKNOWN_FIELD"),
        ("unsafe_closure.csv", "UNSAFE_AUTO_CLOSURE"),
    ):
        res_inv = client.post(
            "/api/v1/policy/bundles/apply",
            headers=adm_headers,
            json={"version_tag": "V3", "invalid_override_file": inv_file},
        )
        assert res_inv.status_code == 422, f"{inv_file}: {res_inv.text}"
        err_codes = [e["error_code"] for e in res_inv.json()["data"]["errors"]]
        assert expected_code in err_codes, f"{inv_file}: got {err_codes}"
        assert res_inv.json()["data"]["kept_active_version"] == "V2"

    # Verify V2 is STILL active and 4+ rejections are audited!
    with SessionFactory() as db:
        active = db.scalar(select(PolicyBundle).where(PolicyBundle.is_active.is_(True)))
        assert active is not None and active.version_tag == "V2"
        rej_cnt = int(db.scalar(select(func.count(PolicyBundleRejection.id))) or 0)
        assert rej_cnt >= 4

    # 8. Apply V3 live -> C001 deadline becomes original_submitted + 2d, asks ONLY access_blocked
    app_v3 = client.post(
        "/api/v1/policy/bundles/apply",
        headers=adm_headers,
        json={"version_tag": "V3"},
    )
    assert app_v3.status_code == 200, app_v3.text
    assert app_v3.json()["data"]["status"] == "APPLIED"
    req_v3 = client.get(f"/api/v1/policy/grievances/{case_ref}/requirements", headers=adm_headers)
    r3 = req_v3.json()["data"]
    assert r3["active_policy_version"] == "V3"
    assert r3["sla_days"] == 2
    assert r3["evidence_mode"] == "before_after"
    # landmark already provided under V2 -> ONLY access_blocked is asked!
    assert [f["field_id"] for f in r3["missing_fields"]] == ["access_blocked"]

    # Check invalid boolean rejected ("maybe")
    bad_bool = client.post(
        f"/api/v1/policy/grievances/{case_ref}/answers",
        headers=adm_headers,
        json={"answers": {"access_blocked": "maybe"}},
    )
    assert bad_bool.status_code == 422

    # 9. Apply V4 live -> affected_sites tightens 1..500 -> 1..100, C002's answer 250 flagged invalid!
    app_v4 = client.post(
        "/api/v1/policy/bundles/apply",
        headers=adm_headers,
        json={"version_tag": "V4"},
    )
    assert app_v4.status_code == 200, app_v4.text
    req_v4_c001 = client.get(f"/api/v1/policy/grievances/{case_ref}/requirements", headers=adm_headers).json()["data"]
    assert req_v4_c001["escalation_hours"] == {"first_hours": 12, "second_hours": 6, "raw": "12|6"}
    assert req_v4_c001["sla_days"] == 3

    req_v4_c002 = client.get(f"/api/v1/policy/grievances/{c002_ref}/requirements", headers=adm_headers).json()["data"]
    invalid_ids = [f["field_id"] for f in req_v4_c002["invalid_fields"]]
    assert "affected_sites" in invalid_ids
    with SessionFactory() as db:
        ans_row = db.scalar(
            select(GrievanceDynamicAnswer)
            .join(Grievance, Grievance.id == GrievanceDynamicAnswer.grievance_id)
            .where(
                Grievance.public_reference == c002_ref,
                GrievanceDynamicAnswer.field_id == "affected_sites",
            )
        )
        assert ans_row is not None and ans_row.is_valid is False

    # 10. Batch verifier evaluates all 8,000 rows per version without mutating live DB
    for ver in ("V2", "V3", "V4"):
        vr = client.post(
            "/api/v1/policy/bundles/verify-cases",
            headers=adm_headers,
            json={"version_tag": ver, "only_issues": True, "page": 1, "page_size": 10},
        )
        assert vr.status_code == 200, vr.text
        summary = vr.json()["data"]["summary"]
        assert summary["total_cases"] == 8000
        assert summary["local_rule_overrides_applied"] > 0
        assert summary["invalid_answer_cases"] > 0
        assert summary["missing_required_cases"] > 0
        assert len(vr.json()["data"]["items"]) == 10
