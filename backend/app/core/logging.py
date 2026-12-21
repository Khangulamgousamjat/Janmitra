import json
import logging
import re
from datetime import UTC, datetime

_REDACTED_KEYS = {
    "password",
    "password_hash",
    "current_password",
    "new_password",
    "otp",
    "otp_code",
    "token",
    "access_token",
    "refresh_token",
    "authorization",
    "cookie",
    "api_key",
    "secret",
    "smtp_password",
}

_SENSITIVE_PATTERN = re.compile(
    r"(bearer\s+[a-z0-9\-._~+/]+=*|password\s*=\s*\S+|otp\s*=\s*\d+)",
    re.IGNORECASE,
)


class JsonRedactingFormatter(logging.Formatter):
    """Structured JSON logs with secret/PII redaction."""

    def format(self, record: logging.LogRecord) -> str:
        raw_message = record.getMessage()
        safe_message = _SENSITIVE_PATTERN.sub("[REDACTED]", raw_message)
        payload: dict[str, object] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": safe_message,
        }
        correlation_id = getattr(record, "correlation_id", None)
        if correlation_id:
            payload["correlation_id"] = correlation_id
        extra_data = getattr(record, "extra_data", None)
        if isinstance(extra_data, dict):
            payload["context"] = {
                k: ("[REDACTED]" if k.lower() in _REDACTED_KEYS else v)
                for k, v in extra_data.items()
            }
        return json.dumps(payload, default=str)


def configure_logging(level: int = logging.INFO) -> None:
    root = logging.getLogger()
    if any(isinstance(h.formatter, JsonRedactingFormatter) for h in root.handlers):
        return
    handler = logging.StreamHandler()
    handler.setFormatter(JsonRedactingFormatter())
    root.handlers = [handler]
    root.setLevel(level)
