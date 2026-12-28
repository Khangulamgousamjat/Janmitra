"""Unit tests for free dynamic /api/v1/public/translate (Groq -> Gemini fallback + caching)."""

from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import app
from app.services.translate_service import clear_translation_cache


@pytest.fixture(autouse=True)
def _reset_cache():
    clear_translation_cache()
    yield
    clear_translation_cache()


def test_translate_uses_groq_and_caches_repeated_calls(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_dummy")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    get_settings.cache_clear()

    groq_resp = MagicMock(status_code=200)
    groq_resp.json.return_value = {
        "choices": [
            {"message": {"content": '{"translations": ["पानी की शिकायत", "GRV-2026-AB12"]}'}}
        ]
    }
    client = TestClient(app)

    with patch("app.services.translate_service.httpx.Client") as mock_client:
        post_fn = mock_client.return_value.__enter__.return_value.post
        post_fn.return_value = groq_resp

        r1 = client.post(
            "/api/v1/public/translate",
            json={"texts": ["Water complaint", "GRV-2026-AB12"], "target_lang": "hi"},
        )
        r2 = client.post(
            "/api/v1/public/translate",
            json={"texts": ["Water complaint", "GRV-2026-AB12"], "target_lang": "hi"},
        )

    assert r1.status_code == 200
    assert r1.json()["data"]["provider"] == "groq"
    assert r1.json()["data"]["translations"] == ["पानी की शिकायत", "GRV-2026-AB12"]
    assert r2.status_code == 200
    assert r2.json()["data"]["provider"] == "cache"
    assert r2.json()["data"]["cached_count"] == 2
    assert post_fn.call_count == 1


def test_translate_falls_back_to_gemini_when_groq_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GROQ_API_KEY", "gsk_bad")
    monkeypatch.setenv("GEMINI_API_KEY", "gem_test")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-4-hydrogen")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    get_settings.cache_clear()

    groq_fail = MagicMock(status_code=429)
    gem_ok = MagicMock(status_code=200)
    gem_ok.json.return_value = {
        "candidates": [
            {"content": {"parts": [{"text": '{"translations": ["पाण्याची तक्रार"]}'}]}}
        ]
    }

    client = TestClient(app)
    with patch("app.services.translate_service.httpx.Client") as mock_client:
        post_fn = mock_client.return_value.__enter__.return_value.post
        post_fn.side_effect = [groq_fail, groq_fail, groq_fail, gem_ok]
        resp = client.post(
            "/api/v1/public/translate",
            json={"texts": ["Water complaint"], "target_lang": "mr"},
        )

    assert resp.status_code == 200
    assert resp.json()["data"]["provider"] == "gemini"
    assert resp.json()["data"]["translations"] == ["पाण्याची तक्रार"]


def test_translate_falls_back_to_openai_when_groq_and_gemini_fail(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GROQ_API_KEY", "gsk_bad")
    monkeypatch.setenv("GEMINI_API_KEY", "gem_bad")
    monkeypatch.setenv("OPENAI_API_KEY", "sk_test")
    monkeypatch.setenv("OPENAI_MODEL", "gpt-4o-mini")
    get_settings.cache_clear()

    fail = MagicMock(status_code=401)
    openai_ok = MagicMock(status_code=200)
    openai_ok.json.return_value = {
        "choices": [{"message": {"content": '{"0": "रस्ता दुरुस्ती"}'}}]
    }

    client = TestClient(app)
    with patch("app.services.translate_service.httpx.Client") as mock_client:
        post_fn = mock_client.return_value.__enter__.return_value.post
        post_fn.side_effect = [fail, fail, openai_ok]
        resp = client.post(
            "/api/v1/public/translate",
            json={"texts": ["Road repair"], "target_lang": "mr"},
        )

    assert resp.status_code == 200
    assert resp.json()["data"]["provider"] == "openai"
    assert resp.json()["data"]["translations"] == ["रस्ता दुरुस्ती"]


def test_llm_service_falls_back_to_groq_when_gemini_404s(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import json
    import urllib.error
    from io import BytesIO
    from urllib import request as urllib_request

    from app.services.llm_service import generate_structured_json

    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GEMINI_API_KEY", "gem_bad")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-4-hydrogen")
    monkeypatch.setenv("GROQ_API_KEY", "gsk_ok")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    get_settings.cache_clear()

    class _FakeResp:
        def read(self) -> bytes:
            return json.dumps(
                {"choices": [{"message": {"content": '{"category_id":"C003","confidence":0.9}'}}]}
            ).encode("utf-8")

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def _fake_urlopen(req, timeout=10):
        if "generativelanguage.googleapis.com" in req.full_url:
            raise urllib.error.HTTPError(req.full_url, 404, "Not Found", {}, BytesIO(b"{}"))
        return _FakeResp()

    monkeypatch.setattr(urllib_request, "urlopen", _fake_urlopen)
    parsed, provider, model = generate_structured_json(
        system_instruction="Return JSON",
        user_payload="water issue",
        timeout=5,
        max_attempts=1,
    )
    assert parsed == {"category_id": "C003", "confidence": 0.9}
    assert provider == "groq"
    assert model == "qwen/qwen3.8-27b"


def test_translate_returns_503_when_no_provider_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GROQ_API_KEY", "")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    get_settings.cache_clear()

    client = TestClient(app)
    resp = client.post(
        "/api/v1/public/translate",
        json={"texts": ["Hello"], "target_lang": "hi"},
    )
    assert resp.status_code == 503


def test_translate_validates_payload_limits() -> None:
    client = TestClient(app)
    too_many = client.post(
        "/api/v1/public/translate",
        json={"texts": ["x"] * 41, "target_lang": "hi"},
    )
    assert too_many.status_code == 422

    bad_lang = client.post(
        "/api/v1/public/translate",
        json={"texts": ["Hello"], "target_lang": "fr"},
    )
    assert bad_lang.status_code == 422
