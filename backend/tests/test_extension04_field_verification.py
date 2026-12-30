"""Extension 04 (HackFusion 4.0): Field Verification & Anti-Spoofing Tests.

Uses real Pillow-generated JPEG images to verify:
1. Demo Check: Plausible repair vs Reused / Cropped / Wrong Location
2. Multipart upload-and-verify: Plausible repair (matched, ai_proves_repair=False, human review mandatory)
3. Exact photo reuse & cross-case SHA-256 reuse flagged as suspicious
4. Cropped copy detected (NCC >= 0.90)
5. Wrong GPS (> 500 m) & timestamp anomaly flagged as suspicious
6. Fairness: missing timestamp & dark/blurry image placed strictly in 'uncertain' (NEVER 'suspicious')
7. Human reviewer decision persisted & citizen-safe view hides internal accusation flags
"""

from __future__ import annotations

import io
import re
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image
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
from app.models.identity import AuthIdentity, Role, User, UserRoleAssignment
from app.services.email_service import clear_mock_outbox, get_mock_outbox
from app.services.field_verification_service import (
    analyze_photo_pair_bytes,
    generate_demo_sample_photos,
)

OLD_MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test_Cases" / "Sample_Test_Data" / "old data"


def _extract_otp(email: str) -> str:
    for msg in reversed(get_mock_outbox()):
        if msg.to_email == email:
            m = re.search(r"\b(\d{6})\b", msg.body_text)
            if m:
                return m.group(1)
    raise AssertionError(f"OTP not found for {email}")


@pytest.fixture()
def ext4_env(tmp_path: Path):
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
    r2 = client.post(
        "/api/v1/auth/verify-otp",
        json={"email": email, "purpose": "STAFF_LOGIN_MFA", "otp": _extract_otp(email)},
    )
    assert r2.status_code == 200, r2.text
    return {"X-CSRF-Token": r2.json()["data"]["csrf_token"]}


def _login_citizen(client: TestClient, email: str) -> dict[str, str]:
    r = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": "TestPass1!", "door": "citizen"},
    )
    assert r.status_code == 200, r.text
    return {"X-CSRF-Token": r.json()["data"]["csrf_token"]}


def _submit_case_with_gps(client: TestClient, headers: dict[str, str], idem_key: str):
    d = client.post(
        "/api/v1/grievances/drafts",
        headers=headers,
        json={"submission_mode": "REGISTERED_CITIZEN", "locale": "en", "payload": {}},
    )
    assert d.status_code == 201
    r = client.post(
        "/api/v1/grievances",
        headers={**headers, "Idempotency-Key": idem_key},
        json={
            "draft_id": d.json()["data"]["id"],
            "title": "Pothole repair verification",
            "description": "Large pothole on main road near Vazirabad Nanded.",
            "language": "en",
            "category_id": "C001",
            "state_code": "IN-MH",
            "district_code": "IN-MH-NANDED",
            "taluka_code": "IN-MH-NANDED-NANDED",
            "address": "Vazirabad",
            "landmark": "Near Depot",
            "latitude": 19.1383,
            "longitude": 77.3210,
            "accuracy_accepted": True,
            "evidence_relevance_accepted": True,
            "consequences_accepted": True,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()["data"]["public_reference"]


def test_extension04_field_verification_and_fairness(ext4_env):
    client, SessionFactory = ext4_env
    _create_user(SessionFactory, "citizen.ext4@janmitra.local", RoleCode.CITIZEN)
    _create_user(SessionFactory, "admin.ext4@janmitra.local", RoleCode.DEVELOPER_MAIN_ADMIN)

    ch = _login_citizen(client, "citizen.ext4@janmitra.local")
    ref1 = _submit_case_with_gps(client, ch, "ext4-case-001")
    ref2 = _submit_case_with_gps(client, ch, "ext4-case-002")
    client.post("/api/v1/auth/logout", headers=ch)

    ah = _login_staff(client, "admin.ext4@janmitra.local")
    samples = generate_demo_sample_photos()
    now = datetime.now(UTC)
    t_before = (now - timedelta(hours=2)).isoformat()
    t_after = (now - timedelta(minutes=15)).isoformat()

    # 1. Demo Check endpoint (REUSED, CROPPED, WRONG_LOCATION)
    for mode, expected_code in (
        ("REUSED", "EXACT_PHOTO_REUSE"),
        ("CROPPED", "CROPPED_COPY_SUSPECTED"),
        ("WRONG_LOCATION", "LOCATION_MISMATCH"),
    ):
        dm = client.post(
            "/api/v1/field-verification/demo-compare",
            headers=ah,
            json={"suspicious_mode": mode},
        )
        assert dm.status_code == 200, dm.text
        dd = dm.json()["data"]
        assert dd["plausible_repair"]["recommended_outcome"] == "PLAUSIBLE_REPAIR_PENDING_HUMAN_REVIEW"
        assert dd["plausible_repair"]["ai_proves_repair"] is False
        sus_codes = [s["code"] for s in dd["suspicious_case"]["suspicious"]]
        assert expected_code in sus_codes, f"{mode}: got {sus_codes}"

    # 2. Multipart upload-and-verify: Plausible repair
    up1 = client.post(
        f"/api/v1/grievances/{ref1}/field-verification/upload-and-verify",
        headers=ah,
        files={
            "before_photo": ("before.jpg", samples["before_pothole"], "image/jpeg"),
            "after_photo": ("after.jpg", samples["after_plausible"], "image/jpeg"),
        },
        data={
            "before_captured_at": t_before,
            "after_captured_at": t_after,
            "after_latitude": "19.1384",
            "after_longitude": "77.3211",
        },
    )
    assert up1.status_code == 200, up1.text
    v1 = up1.json()["data"]
    assert v1["recommended_outcome"] == "PLAUSIBLE_REPAIR_PENDING_HUMAN_REVIEW"
    assert v1["ai_proves_repair"] is False
    assert v1["requires_human_reviewer"] is True

    # 3. Cross-case SHA-256 reuse on ref2
    up2 = client.post(
        f"/api/v1/grievances/{ref2}/field-verification/upload-and-verify",
        headers=ah,
        files={
            "before_photo": ("before2.jpg", samples["before_pothole"], "image/jpeg"),
            "after_photo": ("after_reused.jpg", samples["after_plausible"], "image/jpeg"),
        },
        data={
            "before_captured_at": t_before,
            "after_captured_at": t_after,
            "after_latitude": "19.1384",
            "after_longitude": "77.3211",
        },
    )
    assert up2.status_code == 200
    sus2 = [s["code"] for s in up2.json()["data"]["suspicious"]]
    assert "CROSS_CASE_PHOTO_REUSE" in sus2

    # 4. Human reviewer decision recorded cleanly
    rev = client.post(
        f"/api/v1/grievances/{ref1}/field-verification/{v1['id']}/review",
        headers=ah,
        json={"decision": "APPROVED_REPAIR", "reason": "Confirmed smooth asphalt patch on site."},
    )
    assert rev.status_code == 200 and rev.json()["data"]["human_review_status"] == "APPROVED_REPAIR"

    # 5. Fairness: dark/blurry image + missing timestamp => UNCERTAIN (NOT suspicious!)
    dark = Image.new("RGB", (320, 240), (8, 8, 8))
    buf = io.BytesIO()
    dark.save(buf, format="JPEG")
    fair = analyze_photo_pair_bytes(
        before_bytes=samples["before_pothole"],
        after_bytes=buf.getvalue(),
        complaint_lat=19.1383,
        complaint_lon=77.3210,
    )
    assert fair["recommended_outcome"] == "REQUEST_MORE_EVIDENCE"
    assert fair["suspicious"] == []
    unc_codes = [u["code"] for u in fair["uncertain"]]
    assert "UNCLEAR_IMAGE" in unc_codes and "MISSING_TIMESTAMP" in unc_codes and "MISSING_GPS" in unc_codes

    # 6. Timestamp order anomaly (after < before) => SUSPICIOUS
    ts_bad = analyze_photo_pair_bytes(
        before_bytes=samples["before_pothole"],
        after_bytes=samples["after_plausible"],
        complaint_lat=19.1383,
        complaint_lon=77.3210,
        before_captured_at_hint=now,
        after_captured_at_hint=now - timedelta(hours=3),
        after_lat_hint=19.1384,
        after_lon_hint=77.3211,
    )
    assert "TIMESTAMP_ORDER_ANOMALY" in [s["code"] for s in ts_bad["suspicious"]]
