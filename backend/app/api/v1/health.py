from typing import Any

from fastapi import APIRouter, Request

from app.core.config import get_settings
from app.core.envelope import make_success_response

router = APIRouter(tags=["health"])


@router.get("/health")
async def get_health(request: Request) -> dict[str, Any]:
    """Minimal public liveness/readiness endpoint — zero secrets or PII exposed."""
    settings = get_settings()
    correlation_id = getattr(request.state, "correlation_id", "unknown")

    payload = {
        "service": settings.app_name,
        "version": settings.app_version,
        "env": settings.app_env,
        "profile": settings.app_profile,
        "status": "ok",
        "dependencies": {
            "required": {
                "api": "up",
                "database": "configured" if bool(settings.database_url) else "not_configured",
            },
            "optional": {
                "llm": settings.llm_provider or "not_configured",
                "whisper": settings.whisper_provider,
                "email": (
                    f"{settings.email_provider}_configured"
                    if settings.smtp_configured
                    else "not_configured"
                ),
                "storage": settings.storage_backend,
                "observability": (
                    "langfuse_configured"
                    if settings.observability_configured
                    else "Observability not configured"
                ),
            },
        },
    }
    return make_success_response(
        data=payload,
        message="Service is healthy.",
        correlation_id=correlation_id,
        schema_version=settings.schema_version,
    )
