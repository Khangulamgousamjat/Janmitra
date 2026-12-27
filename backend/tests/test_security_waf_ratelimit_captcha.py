"""Tests for In-App WAF, Sliding-Window Rate Limiting & Cloudflare Turnstile CAPTCHA."""

from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app


@pytest.fixture()
def sec_client() -> TestClient:
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
        future=True,
    )
    Base.metadata.create_all(engine)
    testing_session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    app = create_app()

    def _override_db():
        db = testing_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_db
    return TestClient(app)


def test_public_security_config_never_leaks_secret_key(
    sec_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CAPTCHA_ENABLED", "true")
    monkeypatch.setenv("TURNSTILE_SITE_KEY", "0x4AAAAAAA_PUBLIC_KEY")
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "0x4AAAAAAA_TOP_SECRET")
    get_settings.cache_clear()

    resp = sec_client.get("/api/v1/public/security-config")
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["waf_enabled"] is True
    assert data["rate_limit_enabled"] is True
    assert data["captcha_enabled"] is True
    assert data["turnstile_site_key"] == "0x4AAAAAAA_PUBLIC_KEY"
    assert "TOP_SECRET" not in resp.text


def test_waf_blocks_probe_paths_traversal_sqli_xss_and_scanners(sec_client: TestClient) -> None:
    for probe in ("/.env", "/.git/config", "/wp-admin/login.php", "/api/v1/public/../.env"):
        resp = sec_client.get(probe)
        assert resp.status_code == 403, f"Expected 403 for {probe}, got {resp.status_code}"
        assert resp.headers.get("X-WAF-Action") == "BLOCKED"

    sqli = sec_client.get("/api/v1/public/categories?q=1' UNION SELECT * FROM users--")
    assert sqli.status_code == 403

    xss = sec_client.get("/api/v1/public/categories?q=<script>alert(1)</script>")
    assert xss.status_code == 403

    scanner = sec_client.get("/api/v1/health", headers={"User-Agent": "sqlmap/1.7"})
    assert scanner.status_code == 403

    # Legitimate request passes WAF cleanly
    ok = sec_client.get("/api/v1/health")
    assert ok.status_code == 200


def test_waf_blocks_oversized_non_upload_payload(sec_client: TestClient) -> None:
    resp = sec_client.post(
        "/api/v1/auth/login",
        content=b"{}",
        headers={"Content-Type": "application/json", "Content-Length": str(5 * 1024 * 1024)},
    )
    assert resp.status_code == 413
    assert resp.headers.get("X-WAF-Action") == "BLOCKED"


def test_rate_limiter_enforces_429_and_retry_after_while_exempting_health(
    sec_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RATE_LIMIT_AUTH_PER_MINUTE", "2")
    get_settings.cache_clear()

    headers = {"CF-Connecting-IP": "203.0.113.42"}

    # Health check is exempt from rate limiting
    for _ in range(5):
        assert sec_client.get("/api/v1/health", headers=headers).status_code == 200

    # Strict auth endpoint allows 2 requests, 3rd returns 429 + Retry-After
    url = "/api/v1/auth/forgot-password"
    r1 = sec_client.post(url, json={"email": "a@example.com"}, headers=headers)
    r2 = sec_client.post(url, json={"email": "b@example.com"}, headers=headers)
    r3 = sec_client.post(url, json={"email": "c@example.com"}, headers=headers)

    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    assert r3.json()["error_code"] == "RATE_LIMIT"
    assert int(r3.headers["Retry-After"]) >= 1
    assert r3.headers["X-RateLimit-Remaining"] == "0"


def test_captcha_fails_closed_when_enabled(
    sec_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CAPTCHA_ENABLED", "true")
    monkeypatch.setenv("TURNSTILE_SITE_KEY", "0x4AAAAAAA_PUBLIC")
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "0x4AAAAAAA_SECRET")
    get_settings.cache_clear()

    url = "/api/v1/auth/forgot-password"

    # Missing token -> 403
    missing = sec_client.post(url, json={"email": "user@example.com"})
    assert missing.status_code == 403
    assert missing.json()["data"]["captcha_required"] is True

    # Invalid token -> 403
    bad_resp = MagicMock()
    bad_resp.json.return_value = {"success": False, "error-codes": ["invalid-input-response"]}
    bad_resp.raise_for_status.return_value = None
    with patch("app.services.captcha_service.httpx.Client") as mock_client:
        mock_client.return_value.__enter__.return_value.post.return_value = bad_resp
        rejected = sec_client.post(
            url,
            json={"email": "user@example.com"},
            headers={"X-Captcha-Token": "bad-tok"},
        )
    assert rejected.status_code == 403

    # Valid token passes Turnstile guard (reaches route handler -> 200)
    good_resp = MagicMock()
    good_resp.json.return_value = {"success": True}
    good_resp.raise_for_status.return_value = None
    with patch("app.services.captcha_service.httpx.Client") as mock_client:
        mock_client.return_value.__enter__.return_value.post.return_value = good_resp
        allowed = sec_client.post(
            url,
            json={"email": "user@example.com"},
            headers={"X-Captcha-Token": "good-tok"},
        )
    assert allowed.status_code == 200


def test_captcha_missing_secret_fails_closed_with_503(
    sec_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CAPTCHA_ENABLED", "true")
    monkeypatch.setenv("TURNSTILE_SITE_KEY", "0x4AAAAAAA_PUBLIC")
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "")
    get_settings.cache_clear()

    resp = sec_client.post(
        "/api/v1/auth/forgot-password",
        json={"email": "user@example.com"},
        headers={"X-Captcha-Token": "some-token"},
    )
    assert resp.status_code == 503


def test_login_skips_captcha_for_fast_signin_when_enabled(
    sec_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CAPTCHA_ENABLED", "true")
    monkeypatch.setenv("TURNSTILE_SITE_KEY", "0x4AAAAAAA_PUBLIC")
    monkeypatch.setenv("TURNSTILE_SECRET_KEY", "0x4AAAAAAA_SECRET")
    get_settings.cache_clear()

    # Login must NOT return captcha_required even without X-Captcha-Token
    resp = sec_client.post(
        "/api/v1/auth/login",
        json={"identifier": "nobody@example.com", "password": "wrong", "door": "citizen"},
    )
    assert resp.status_code == 401
    assert not (resp.json().get("data") or {}).get("captcha_required")
