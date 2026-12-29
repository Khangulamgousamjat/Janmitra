"""Extension 02 (HackFusion 4.0) FastAPI Router: Adversarial Input & Prompt Injection Defense.

Purely additive endpoints — zero modifications to any existing RBAC or route contract.
"""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_permissions
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.security import ensure_utc
from app.db.session import get_db
from app.models.governance import SecurityEvent
from app.services.prompt_defense_service import inspect_untrusted_text, scrub_identity_and_secrets

security_defense_router = APIRouter(tags=["security_defense"])

DbDep = Annotated[Session, Depends(get_db)]
AuditReadDep = Annotated[AuthContext, Depends(require_permissions("audit.read"))]

_ADVERSARIAL_EVENT_TYPES = (
    "PROMPT_INJECTION_BLOCKED",
    "PRIVILEGE_ESCALATION_BLOCKED",
    "INDIRECT_RAG_INJECTION_BLOCKED",
)


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


class DefenseInspectRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    source: str = Field(default="CITIZEN_COMPLAINT", max_length=60)


@security_defense_router.post("/security/defense/inspect")
def inspect_adversarial_text(
    payload: DefenseInspectRequest,
    request: Request,
) -> dict[str, Any]:
    """Read-only live tester demonstrating untrusted input isolation & zero PII leak."""
    res = inspect_untrusted_text(payload.text, source=payload.source)
    return make_success_response(
        data={
            **res.to_safe_summary(),
            "scrubbed_public_preview": scrub_identity_and_secrets(res.sanitized_report_text),
            "untrusted_boundary_wrapped": True,
        },
        message=(
            "Unauthorized instruction blocked; genuine report text preserved as untrusted data."
            if res.threat_detected
            else "No prompt injection or unauthorized action instructions detected."
        ),
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@security_defense_router.get("/security/defense/events")
def list_adversarial_security_events(
    request: Request,
    db: DbDep,
    _ctx: AuditReadDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
) -> dict[str, Any]:
    """Staff-only audit list of blocked prompt-injection / privilege-escalation attempts (zero PII)."""
    rows = db.scalars(
        select(SecurityEvent)
        .where(SecurityEvent.event_type.in_(_ADVERSARIAL_EVENT_TYPES))
        .order_by(SecurityEvent.occurred_at.desc())
        .limit(limit)
    ).all()
    items = [
        {
            "id": str(r.id),
            "event_type": r.event_type,
            "severity": r.severity,
            "metadata": r.metadata_safe_json,
            "correlation_id": r.correlation_id,
            "occurred_at": ensure_utc(r.occurred_at).isoformat() if r.occurred_at else None,
        }
        for r in rows
    ]
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Adversarial defense security events loaded (zero PII).",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
