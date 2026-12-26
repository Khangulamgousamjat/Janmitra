"""Unit tests for HTTPS Email Adapters (Resend/Brevo) & Storage (S3/local + malware scan)."""

import sys
import types
from unittest.mock import MagicMock, patch

import pytest

from app.core.config import get_settings
from app.core.errors import AppError
from app.db.enums import ScanStatus
from app.services import email_service, storage_service


def test_resend_https_email_sends_bearer_and_never_leaks_key(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("EMAIL_PROVIDER", "resend")
    monkeypatch.setenv("RESEND_API_KEY", "re_test_secret_123")
    monkeypatch.setenv("EMAIL_FROM_ADDRESS", "no-reply@example.com")
    get_settings.cache_clear()

    ok_resp = MagicMock(status_code=200)
    with patch("app.services.email_service.httpx.Client") as mock_client:
        post_fn = mock_client.return_value.__enter__.return_value.post
        post_fn.return_value = ok_resp
        email_service.send_email(
            to_email="citizen@example.com",
            subject="OTP",
            body_text="Your code is 123456",
            template_kind="otp_signup",
        )
        args, kwargs = post_fn.call_args
        assert args[0] == "https://api.resend.com/emails"
        assert kwargs["headers"]["Authorization"] == "Bearer re_test_secret_123"
        assert kwargs["json"]["to"] == ["citizen@example.com"]

    bad_resp = MagicMock(status_code=403)
    with patch("app.services.email_service.httpx.Client") as mock_client:
        mock_client.return_value.__enter__.return_value.post.return_value = bad_resp
        with pytest.raises(AppError) as exc:
            email_service.send_email(
                to_email="citizen@example.com",
                subject="OTP",
                body_text="code",
                template_kind="otp_signup",
            )
    assert exc.value.status_code == 503
    assert "re_test_secret_123" not in exc.value.message


def test_brevo_https_email_sends_api_key_header(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("EMAIL_PROVIDER", "brevo")
    monkeypatch.setenv("BREVO_API_KEY", "xkeysib_test_999")
    monkeypatch.setenv("EMAIL_FROM_ADDRESS", "verified@example.com")
    get_settings.cache_clear()

    ok_resp = MagicMock(status_code=201)
    with patch("app.services.email_service.httpx.Client") as mock_client:
        post_fn = mock_client.return_value.__enter__.return_value.post
        post_fn.return_value = ok_resp
        email_service.send_email(
            to_email="admin@example.com",
            subject="MFA",
            body_text="Your MFA code is 654321",
            template_kind="otp_staff_login_mfa",
        )
        args, kwargs = post_fn.call_args
        assert args[0] == "https://api.brevo.com/v3/smtp/email"
        assert kwargs["headers"]["api-key"] == "xkeysib_test_999"
        assert kwargs["json"]["to"] == [{"email": "admin@example.com"}]


def test_malware_scan_blocks_eicar_and_gives_clear_pending_message(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("MALWARE_SCAN_MODE", "fail_closed")
    get_settings.cache_clear()

    status, reason = storage_service.scan_bytes_for_malware(b"%PDF-1.4 clean content")
    assert status == ScanStatus.PENDING
    assert reason == "Uploaded safely — awaiting active antivirus scan."

    bad_status, bad_reason = storage_service.scan_bytes_for_malware(
        storage_service._EICAR_SIGNATURE,
    )
    assert bad_status == ScanStatus.REJECTED
    assert bad_reason is not None


def test_s3_storage_adapter_uploads_and_deletes_via_path_style(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("STORAGE_BACKEND", "s3")
    monkeypatch.setenv("STORAGE_BUCKET", "assets")
    monkeypatch.setenv("AWS_ENDPOINT_URL_S3", "https://example.storage.neon.tech")
    monkeypatch.setenv("AWS_ACCESS_KEY_ID", "nak_dummy")
    monkeypatch.setenv("AWS_SECRET_ACCESS_KEY", "nsk_dummy")
    monkeypatch.setenv("AWS_REGION", "ap-southeast-1")
    get_settings.cache_clear()

    fake_client = MagicMock()
    fake_boto3 = types.SimpleNamespace(client=MagicMock(return_value=fake_client))

    class _FakeConfig:
        def __init__(self, **kwargs):
            self.kwargs = kwargs

    fake_botocore_config = types.SimpleNamespace(Config=_FakeConfig)

    with patch.dict(
        sys.modules,
        {"boto3": fake_boto3, "botocore": types.ModuleType("botocore"),
         "botocore.config": fake_botocore_config},
    ):
        key, sha = storage_service.store_private_evidence_bytes(b"%PDF-1.4 demo", ".pdf")
        assert key.startswith("evidence/") and key.endswith(".pdf")
        assert len(sha) == 64
        fake_client.put_object.assert_called_once()
        put_kwargs = fake_client.put_object.call_args.kwargs
        assert put_kwargs["Bucket"] == "assets"
        assert put_kwargs["Key"] == key

        storage_service.delete_private_evidence_object(key)
        fake_client.delete_object.assert_called_once_with(Bucket="assets", Key=key)
