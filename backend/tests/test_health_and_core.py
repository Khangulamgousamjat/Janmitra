from fastapi.testclient import TestClient

from app.core.errors import AppError, ErrorCode
from app.main import create_app


def test_health_returns_standard_envelope_and_security_headers() -> None:
    app = create_app()
    client = TestClient(app)

    response = client.get("/api/v1/health", headers={"X-Correlation-ID": "test-cid-123"})

    assert response.status_code == 200
    assert response.headers["X-Correlation-ID"] == "test-cid-123"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert "frame-ancestors 'none'" in response.headers["Content-Security-Policy"]

    body = response.json()
    assert body["status"] == "success"
    assert body["error_code"] is None
    assert body["metadata"]["correlation_id"] == "test-cid-123"
    assert body["data"]["dependencies"]["required"]["api"] == "up"
    assert body["data"]["profile"] == "hackfusion_demo"
    # Must never leak secrets in public health response
    text = response.text.lower()
    assert "smtp_password" not in text
    assert "secret_key" not in text


def test_health_generates_correlation_id_when_absent() -> None:
    client = TestClient(create_app())
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert len(response.headers["X-Correlation-ID"]) >= 16


def test_not_found_returns_standard_error_envelope() -> None:
    client = TestClient(create_app())
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["status"] == "error"
    assert body["error_code"] == ErrorCode.NOT_FOUND
    assert body["metadata"]["correlation_id"] == response.headers["X-Correlation-ID"]


def test_app_error_maps_error_code_without_stack_trace() -> None:
    app = create_app()

    @app.get("/api/v1/_test-conflict")
    async def trigger_conflict() -> None:
        raise AppError(
            message="This record was updated by another user.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )

    client = TestClient(app)
    response = client.get("/api/v1/_test-conflict")
    assert response.status_code == 409
    body = response.json()
    assert body["status"] == "error"
    assert body["error_code"] == ErrorCode.CONFLICT
    assert "traceback" not in response.text.lower()


def test_cors_allows_configured_frontend_origin() -> None:
    client = TestClient(create_app())
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert response.headers.get("access-control-allow-credentials") == "true"
