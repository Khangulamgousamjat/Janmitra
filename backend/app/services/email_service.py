"""Email delivery adapter (SMTP TLS or mock_outbox for dev/tests). Never logs raw OTPs."""

import logging
import smtplib
from dataclasses import dataclass
from datetime import UTC, datetime
from email.message import EmailMessage

from app.core.config import get_settings
from app.core.errors import AppError, ErrorCode

logger = logging.getLogger("janmitra.email")


@dataclass(frozen=True)
class OutboxEmail:
    to_email: str
    subject: str
    body_text: str
    template_kind: str
    sent_at: str


_MOCK_OUTBOX: list[OutboxEmail] = []


def get_mock_outbox() -> list[OutboxEmail]:
    return list(_MOCK_OUTBOX)


def clear_mock_outbox() -> None:
    _MOCK_OUTBOX.clear()


def send_email(
    *,
    to_email: str,
    subject: str,
    body_text: str,
    template_kind: str,
) -> None:
    settings = get_settings()
    if settings.email_provider == "mock_outbox" or (
        settings.app_env in {"development", "test"} and not settings.smtp_configured
    ):
        _MOCK_OUTBOX.append(
            OutboxEmail(
                to_email=to_email,
                subject=subject,
                body_text=body_text,
                template_kind=template_kind,
                sent_at=datetime.now(UTC).isoformat(),
            )
        )
        return

    if not settings.smtp_configured:
        raise AppError(
            message="Email service is not configured on this server.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    msg = EmailMessage()
    msg["From"] = f"{settings.email_from_name} <{settings.email_from_address}>"
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body_text)

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=12) as client:
            if settings.smtp_use_tls:
                client.starttls()
            if settings.smtp_username and settings.smtp_password:
                client.login(settings.smtp_username, settings.smtp_password)
            client.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        logger.warning("smtp_auth_failed")
        raise AppError(
            message="Email verification service rejected server credentials. Contact admin.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc
    except TimeoutError as exc:
        logger.warning("smtp_timeout")
        raise AppError(
            message=(
                "Verification email server timed out (outbound SMTP port may be blocked "
                "on this host). Please retry or contact admin."
            ),
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc
    except (OSError, smtplib.SMTPException) as exc:
        logger.warning("smtp_delivery_failed: %s", type(exc).__name__)
        raise AppError(
            message="Could not send verification email right now. Please retry shortly.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc
