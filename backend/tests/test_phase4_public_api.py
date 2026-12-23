from fastapi.testclient import TestClient

from app.main import create_app


def test_public_departments_returns_all_20_without_leaking_contacts() -> None:
    client = TestClient(create_app())
    response = client.get("/api/v1/public/departments")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "success"
    assert body["data"]["total"] == 20
    assert len(body["data"]["items"]) == 20
    # Must NEVER expose .invalid demo emails or mock webhook IDs
    raw_text = response.text.lower()
    assert ".invalid" not in raw_text
    assert "mock-webhook" not in raw_text


def test_public_categories_returns_all_30_with_sensitive_policy_flags() -> None:
    client = TestClient(create_app())
    response = client.get("/api/v1/public/categories")
    assert response.status_code == 200
    items = response.json()["data"]["items"]
    assert len(items) == 30
    sensitive = {row["category_id"] for row in items if row["sensitive"]}
    assert {"C010", "C017", "C018", "C026", "C030"}.issubset(sensitive)
    for row in items:
        if row["sensitive"]:
            assert row["auto_resolution_allowed"] is False


def test_public_announcements_returns_multilingual_ticker_items() -> None:
    client = TestClient(create_app())
    response = client.get("/api/v1/public/announcements")
    assert response.status_code == 200
    items = response.json()["data"]["items"]
    assert len(items) >= 1
    assert items[0]["message_en"]
    assert items[0]["message_hi"]
    assert items[0]["message_mr"]


def test_public_portal_config_returns_emblems_and_pm_cm_slots() -> None:
    client = TestClient(create_app())
    response = client.get("/api/v1/public/portal-config")
    assert response.status_code == 200
    data = response.json()["data"]
    asset_keys = {a["asset_key"] for a in data["assets"]}
    assert {"india_emblem", "maharashtra_seal", "red_fort_banner"}.issubset(asset_keys)
    leaders = [leader["leader_name"] for leader in data["leadership"]]
    assert "Shri Narendra Modi" in leaders
    assert "Shri Devendra Fadnavis" in leaders
    assert all(leader["authorised_for_prod"] is False for leader in data["leadership"])
