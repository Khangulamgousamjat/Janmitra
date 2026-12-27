"""Autonomous backend tool execution: Department WorkOrder webhooks (mock / n8n / Zapier)
& simulated WhatsApp channel notifications.

Safety invariants:
- NEVER sends HTTP requests to synthetic `.invalid` or `MOCK-WEBHOOK-*` addresses.
- Live webhook calls ONLY run when `WORKFLOW_WEBHOOK_URL` starts with `https://`.
- Payloads are strictly PII-free (zero citizen name, email, phone, GPS, or sensitive text).
- Honestly labels simulated deliveries (`mock_mode=True`, `status='MOCK_DISPATCHED'` /
  `'SIMULATED_SENT'`).
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import urllib.error
import urllib.request
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.enums import ActorType, NotificationChannel
from app.models.ai import AiActionExecution
from app.models.governance import AuditEvent
from app.models.grievance import Grievance
from app.models.identity import Department, DepartmentChannel
from app.models.workflow import Notification, WorkOrder

logger = logging.getLogger("janmitra.tools")


def _lookup_department_webhook_ref(db: Session, department: Department) -> str:
    channels = db.scalars(
        select(DepartmentChannel).where(
            DepartmentChannel.department_id == department.id,
            DepartmentChannel.active.is_(True),
        )
    ).all()
    for ch in channels:
        if ch.endpoint_ref and "WEBHOOK" in ch.endpoint_ref.upper():
            return ch.endpoint_ref
    return f"MOCK-WEBHOOK-{department.source_department_id}"


def _build_safe_webhook_payload(
    *,
    grv: Grievance,
    department: Department,
    action_type: str,
    webhook_ref: str,
    event_time: datetime,
) -> dict[str, Any]:
    return {
        "event": "janmitra.grievance.dispatched",
        "action_type": action_type,
        "public_reference": grv.public_reference,
        "department_id": department.source_department_id,
        "department_name": department.name,
        "status": grv.status.value,
        "priority": grv.priority.value,
        "sensitive": bool(grv.sensitive),
        "webhook_channel_ref": webhook_ref,
        "timestamp": event_time.isoformat(),
    }


def _send_live_https_webhook(
    *,
    url: str,
    payload_bytes: bytes,
    signing_secret: str,
    timeout: int = 5,
) -> tuple[bool, int | None, str | None]:
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "JanMitra-Workflow-Dispatcher/2.0",
    }
    if signing_secret:
        sig = hmac.new(
            signing_secret.encode("utf-8"),
            payload_bytes,
            hashlib.sha256,
        ).hexdigest()
        headers["X-JanMitra-Signature"] = f"sha256={sig}"

    req = urllib.request.Request(url, data=payload_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:  # noqa: S310
            return (200 <= resp.status < 300), int(resp.status), None
    except urllib.error.HTTPError as exc:
        logger.warning("workflow_webhook_http_error status=%s", exc.code)
        return False, int(exc.code), f"http_{exc.code}"
    except (OSError, ValueError) as exc:
        logger.warning("workflow_webhook_failed error=%s", type(exc).__name__)
        return False, None, type(exc).__name__


def dispatch_workflow_webhook(
    db: Session,
    *,
    grv: Grievance,
    department: Department,
    action_type: str,
    correlation_id: str,
    actor_type: ActorType = ActorType.AI_SYSTEM,
    actor_user_id: uuid.UUID | None = None,
    ai_run_id: uuid.UUID | None = None,
) -> dict[str, Any]:
    """Create WorkOrder + dispatch optional live n8n/Zapier webhook (or honest mock)."""
    settings = get_settings()
    now = datetime.now(UTC)
    webhook_ref = _lookup_department_webhook_ref(db, department)
    payload = _build_safe_webhook_payload(
        grv=grv,
        department=department,
        action_type=action_type,
        webhook_ref=webhook_ref,
        event_time=now,
    )
    payload_bytes = json.dumps(payload, sort_keys=True).encode("utf-8")
    payload_hash = hashlib.sha256(payload_bytes).hexdigest()

    live_url = (settings.workflow_webhook_url or "").strip()
    is_live_candidate = (
        live_url.startswith("https://")
        and ".invalid" not in live_url.lower()
        and "mock-webhook" not in live_url.lower()
    )

    mock_mode = True
    wo_status = "MOCK_DISPATCHED"
    http_status: int | None = None
    error_code: str | None = None
    external_ref = f"WO-{now.year}-{uuid.uuid4().hex[:6].upper()}-{webhook_ref}"

    if is_live_candidate:
        ok, http_status, error_code = _send_live_https_webhook(
            url=live_url,
            payload_bytes=payload_bytes,
            signing_secret=settings.webhook_signing_secret,
        )
        mock_mode = False
        wo_status = "DISPATCHED" if ok else "FAILED"

    wo = WorkOrder(
        grievance_id=grv.id,
        department_id=department.id,
        created_by=actor_user_id,
        external_reference=external_ref,
        mock_mode=mock_mode,
        payload_hash=payload_hash,
        status=wo_status,
        created_at=now,
    )
    db.add(wo)
    db.flush()

    if ai_run_id is not None:
        outcome = "EXECUTED_LIVE" if (not mock_mode and wo_status == "DISPATCHED") else (
            "EXECUTED_MOCK" if mock_mode else "FAILED"
        )
        db.add(
            AiActionExecution(
                ai_run_id=ai_run_id,
                action_type="DISPATCH_DEPARTMENT_WEBHOOK",
                target_type="work_order",
                target_id=str(wo.id),
                request_hash=payload_hash,
                outcome=outcome,
                idempotency_key=f"ai-wh-{ai_run_id}-{wo.id}",
                error_code=error_code,
            )
        )

    db.add(
        AuditEvent(
            actor_type=actor_type,
            actor_id=actor_user_id,
            action="WORKFLOW_WEBHOOK_DISPATCHED",
            entity_type="work_order",
            entity_id=str(wo.id),
            after_json={
                "external_reference": external_ref,
                "department_id": department.source_department_id,
                "mock_mode": mock_mode,
                "status": wo_status,
                "http_status": http_status,
            },
            correlation_id=correlation_id,
            outcome="SUCCESS" if wo_status != "FAILED" else "FAILED",
        )
    )
    return {
        "work_order_id": str(wo.id),
        "external_reference": external_ref,
        "webhook_channel_ref": webhook_ref,
        "mock_mode": mock_mode,
        "status": wo_status,
        "http_status": http_status,
        "payload_hash": payload_hash,
    }


def dispatch_whatsapp_simulation(
    db: Session,
    *,
    grv: Grievance,
    event_type: str,
    message: str,
    ai_run_id: uuid.UUID | None = None,
) -> dict[str, Any]:
    """Queue an honestly labeled simulated WhatsApp channel status update (zero PII)."""
    now = datetime.now(UTC)
    safe_msg = message.strip()[:280]
    notif = Notification(
        user_id=grv.citizen_user_id,
        guest_contact_id=grv.guest_contact_id,
        grievance_id=grv.id,
        event_type=event_type,
        channel=NotificationChannel.WHATSAPP,
        payload_safe_json={
            "public_reference": grv.public_reference,
            "status": grv.status.value,
            "message": safe_msg,
            "channel_mode": "SIMULATED_WHATSAPP",
        },
        status="SIMULATED_SENT",
        created_at=now,
    )
    db.add(notif)
    db.flush()

    if ai_run_id is not None:
        req_hash = hashlib.sha256(f"{grv.public_reference}:{event_type}".encode()).hexdigest()
        db.add(
            AiActionExecution(
                ai_run_id=ai_run_id,
                action_type="SEND_WHATSAPP_STATUS_UPDATE",
                target_type="notification",
                target_id=str(notif.id),
                request_hash=req_hash,
                outcome="SIMULATED_SENT",
                idempotency_key=f"ai-wa-{ai_run_id}-{notif.id}",
            )
        )
    return {
        "notification_id": str(notif.id),
        "channel": NotificationChannel.WHATSAPP.value,
        "status": "SIMULATED_SENT",
        "message": safe_msg,
    }
