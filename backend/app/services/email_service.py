"""Email delivery adapter: Brevo/Resend HTTPS (port 443), SMTP TLS, or mock_outbox.

Never logs raw OTP codes, API keys, or SMTP passwords.
"""

import logging
import smtplib
from dataclasses import dataclass
from datetime import UTC, datetime
from email.message import EmailMessage

import httpx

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


def _send_via_resend(*, to_email: str, subject: str, body_text: str) -> None:
    settings = get_settings()
    if not settings.resend_api_key or not settings.email_from_address:
        raise AppError(
            message="Resend email service is missing API key or sender address.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )
    sender = f"{settings.email_from_name} <{settings.email_from_address}>"
    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.resend_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": sender,
                    "to": [to_email],
                    "subject": subject,
                    "text": body_text,
                },
            )
            if resp.status_code >= 400:
                logger.warning("resend_delivery_failed status=%s", resp.status_code)
                raise AppError(
                    message=(
                        "Verification email provider rejected the request. "
                        "Check sender verification and API key."
                    ),
                    error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
                    status_code=503,
                )
    except AppError:
        raise
    except Exception as exc:
        logger.warning("resend_network_failed: %s", type(exc).__name__)
        raise AppError(
            message="Could not reach verification email service right now. Please retry shortly.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc


def _send_via_brevo(*, to_email: str, subject: str, body_text: str) -> None:
    settings = get_settings()
    if not settings.brevo_api_key or not settings.email_from_address:
        raise AppError(
            message="Brevo email service is missing API key or sender address.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )
    try:
        with httpx.Client(timeout=12.0) as client:
            resp = client.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={
                    "api-key": settings.brevo_api_key,
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                json={
                    "sender": {
                        "name": settings.email_from_name,
                        "email": settings.email_from_address,
                    },
                    "to": [{"email": to_email}],
                    "subject": subject,
                    "textContent": body_text,
                },
            )
            if resp.status_code >= 400:
                logger.warning("brevo_delivery_failed status=%s", resp.status_code)
                raise AppError(
                    message=(
                        "Verification email provider rejected the request. "
                        "Check verified sender email and API key."
                    ),
                    error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
                    status_code=503,
                )
    except AppError:
        raise
    except Exception as exc:
        logger.warning("brevo_network_failed: %s", type(exc).__name__)
        raise AppError(
            message="Could not reach verification email service right now. Please retry shortly.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc


def _send_via_smtp(*, to_email: str, subject: str, body_text: str) -> None:
    settings = get_settings()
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
                "Verification email server timed out (outbound SMTP port 587 may be blocked "
                "on this host). Switch EMAIL_PROVIDER to 'brevo' or 'resend' (HTTPS port 443)."
            ),
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc
    except (OSError, smtplib.SMTPException) as exc:
        logger.warning("smtp_delivery_failed: %s", type(exc).__name__)
        raise AppError(
            message=(
                "Could not send verification email via SMTP (port 587 may be blocked on this "
                "host). Configure EMAIL_PROVIDER=brevo or resend (HTTPS port 443)."
            ),
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        ) from exc


def send_email(
    *,
    to_email: str,
    subject: str,
    body_text: str,
    template_kind: str,
) -> None:
    """Send email with automatic fallback across configured providers (Brevo -> Resend -> SMTP).

    If primary provider hits its daily free cap (e.g. Brevo 300/day) or has a transient outage,
    automatically fails over to any other configured provider so OTPs & receipts keep flowing!
    """
    settings = get_settings()
    if settings.email_provider == "mock_outbox" or (
        settings.app_env in {"development", "test"}
        and settings.email_provider == "smtp"
        and not settings.smtp_configured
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

    candidates: list[str] = []
    if settings.email_provider in {"brevo", "resend", "smtp"}:
        candidates.append(settings.email_provider)
    if (
        "brevo" not in candidates
        and settings.brevo_api_key
        and settings.email_from_address
    ):
        candidates.append("brevo")
    if (
        "resend" not in candidates
        and settings.resend_api_key
        and settings.email_from_address
    ):
        candidates.append("resend")
    if "smtp" not in candidates and settings.smtp_configured:
        candidates.append("smtp")

    if not candidates:
        raise AppError(
            message="Email service is not configured on this server.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )

    last_err: AppError | None = None
    for provider in candidates:
        try:
            if provider == "brevo":
                _send_via_brevo(to_email=to_email, subject=subject, body_text=body_text)
            elif provider == "resend":
                _send_via_resend(to_email=to_email, subject=subject, body_text=body_text)
            else:
                _send_via_smtp(to_email=to_email, subject=subject, body_text=body_text)
            if provider != settings.email_provider:
                logger.info("email_delivered_via_fallback provider=%s", provider)
            return
        except AppError as exc:
            last_err = exc
            logger.warning(
                "email_provider_attempt_failed provider=%s remaining=%d",
                provider,
                len(candidates) - candidates.index(provider) - 1,
            )
            continue

    assert last_err is not None
    raise last_err
