from typing import Any

from fastapi import status


class ErrorCode:
    VALIDATION_ERROR = "VALIDATION_ERROR"
    UNAUTHORIZED = "UNAUTHORIZED"
    FORBIDDEN = "FORBIDDEN"
    NOT_FOUND = "NOT_FOUND"
    CONFLICT = "CONFLICT"
    FILE_TOO_LARGE = "FILE_TOO_LARGE"
    UNSUPPORTED_MEDIA = "UNSUPPORTED_MEDIA"
    POLICY_CONFLICT = "POLICY_CONFLICT"
    RATE_LIMIT = "RATE_LIMIT"
    TIMEOUT = "TIMEOUT"
    UNAVAILABLE_DEPENDENCY = "UNAVAILABLE_DEPENDENCY"
    MALFORMED_MODEL_OUTPUT = "MALFORMED_MODEL_OUTPUT"
    UNEXPECTED_INTERNAL_FAILURE = "UNEXPECTED_INTERNAL_FAILURE"


class AppError(Exception):
    """Domain/API exception formatted into the standard JanMitra response envelope."""

    def __init__(
        self,
        *,
        message: str,
        error_code: str = ErrorCode.UNEXPECTED_INTERNAL_FAILURE,
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.error_code = error_code
        self.status_code = status_code
        self.details = details or {}
