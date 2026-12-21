from datetime import UTC, datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class ResponseMetadata(BaseModel):
    timestamp: str = Field(default_factory=lambda: datetime.now(UTC).isoformat())
    correlation_id: str
    schema_version: str = "v1"
    confidence: float | None = None
    references: list[str] = Field(default_factory=list)


class ApiEnvelope[T](BaseModel):
    status: Literal["success", "error", "warning", "no_results"]
    message: str
    data: T | None = None
    error_code: str | None = None
    metadata: ResponseMetadata


def make_success_response(
    *,
    data: Any,
    message: str = "OK",
    correlation_id: str,
    schema_version: str = "v1",
) -> dict[str, Any]:
    return ApiEnvelope(
        status="success",
        message=message,
        data=data,
        error_code=None,
        metadata=ResponseMetadata(
            correlation_id=correlation_id,
            schema_version=schema_version,
        ),
    ).model_dump()


def make_error_response(
    *,
    message: str,
    error_code: str,
    correlation_id: str,
    schema_version: str = "v1",
    data: Any = None,
) -> dict[str, Any]:
    return ApiEnvelope(
        status="error",
        message=message,
        data=data,
        error_code=error_code,
        metadata=ResponseMetadata(
            correlation_id=correlation_id,
            schema_version=schema_version,
        ),
    ).model_dump()
