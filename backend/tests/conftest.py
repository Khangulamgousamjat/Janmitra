import os

import pytest

from app.core.config import get_settings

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
    "EMAIL_FROM_ADDRESS": "",
    "LLM_PROVIDER": "",
    "GEMINI_API_KEY": "",
    "GEMINI_MODEL": "",
    "OPENAI_API_KEY": "",
    "OPENAI_MODEL": "",
    "EMBEDDING_PROVIDER": "",
    "EMBEDDING_MODEL": "",
    "LANGFUSE_PUBLIC_KEY": "",
    "LANGFUSE_SECRET_KEY": "",
    "LANGFUSE_HOST": "",
    "GOOGLE_CLIENT_ID": "",
}

for _key, _value in _TEST_ENV_DEFAULTS.items():
    os.environ[_key] = _value
get_settings.cache_clear()


@pytest.fixture(autouse=True)
def _isolate_settings_env(monkeypatch: pytest.MonkeyPatch):
    for key, value in _TEST_ENV_DEFAULTS.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()
