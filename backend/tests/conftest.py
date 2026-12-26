import os

import pytest

from app.core.config import get_settings
from app.core.rate_limit import reset_rate_limit_buckets

# Isolate the entire test suite from any local backend/.env containing live cloud credentials.
_TEST_ENV_DEFAULTS = {
    "APP_ENV": "test",
    "APP_PROFILE": "hackfusion_demo",
    "DATABASE_URL": "",
    "CORS_ORIGINS": "http://localhost:3000",
    "COOKIE_SECURE": "false",
    "COOKIE_SAMESITE": "lax",
    "EMAIL_PROVIDER": "mock_outbox",
    "SMTP_HOST": "",
    "SMTP_USERNAME": "",
    "SMTP_PASSWORD": "",
    "RESEND_API_KEY": "",
    "BREVO_API_KEY": "",
    "EMAIL_FROM_ADDRESS": "",
    "STORAGE_BACKEND": "local_private",
    "STORAGE_BUCKET": "",
    "AWS_ENDPOINT_URL_S3": "",
    "AWS_ACCESS_KEY_ID": "",
    "AWS_SECRET_ACCESS_KEY": "",
    "AWS_REGION": "ap-southeast-1",
    "LLM_PROVIDER": "",
    "GEMINI_API_KEY": "",
    "GEMINI_MODEL": "",
    "OPENAI_API_KEY": "",
    "OPENAI_MODEL": "",
    "GROQ_API_KEY": "",
    "EMBEDDING_PROVIDER": "",
    "EMBEDDING_MODEL": "",
    "LANGFUSE_PUBLIC_KEY": "",
    "LANGFUSE_SECRET_KEY": "",
    "LANGFUSE_HOST": "",
    "GOOGLE_CLIENT_ID": "",
    "WAF_ENABLED": "true",
    "RATE_LIMIT_ENABLED": "true",
    "CAPTCHA_ENABLED": "false",
    "TURNSTILE_SITE_KEY": "",
    "TURNSTILE_SECRET_KEY": "",
}

for _key, _value in _TEST_ENV_DEFAULTS.items():
    os.environ[_key] = _value
get_settings.cache_clear()


@pytest.fixture(autouse=True)
def _isolate_settings_env(monkeypatch: pytest.MonkeyPatch):
    for key, value in _TEST_ENV_DEFAULTS.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()
    reset_rate_limit_buckets()
    yield
    reset_rate_limit_buckets()
    get_settings.cache_clear()
