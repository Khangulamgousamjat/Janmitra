"""Pydantic v2 DTOs for Extension 01: Live Policy & Schema Versioning."""

from typing import Any

from pydantic import BaseModel, Field


class CustomBundleCsvPayload(BaseModel):
    """Optional uploaded CSV strings for validating/applying a custom policy bundle."""

    department_directory_csv: str | None = Field(default=None, max_length=2_000_000)
    fields_csv: str | None = Field(default=None, max_length=500_000)
    grievance_category_master_csv: str | None = Field(default=None, max_length=2_000_000)
    local_rules_csv: str | None = Field(default=None, max_length=2_000_000)


class ValidateBundleRequest(BaseModel):
    version_tag: str = Field(default="V2", min_length=1, max_length=32)
    invalid_override_file: str | None = Field(
        default=None,
        max_length=120,
        description="Optional filename from invalid_V3/ to test rejection safely.",
    )
    custom_csvs: CustomBundleCsvPayload | None = None
    record_rejection: bool = Field(
        default=True,
        description="When validation fails, log the rejection audit event.",
    )


class ApplyBundleRequest(BaseModel):
    version_tag: str = Field(..., min_length=1, max_length=32)
    invalid_override_file: str | None = Field(default=None, max_length=120)
    custom_csvs: CustomBundleCsvPayload | None = None
    notes: str | None = Field(default=None, max_length=1000)
    allow_out_of_order: bool = Field(
        default=False,
        description="Normally false to enforce V2 -> V3 -> V4 order strictly.",
    )


class VerifyCasesRequest(BaseModel):
    version_tag: str = Field(..., min_length=1, max_length=32)
    state_filter: str | None = Field(default=None, pattern="^(NEW|OPEN)$")
    only_issues: bool = Field(default=False)
    category_id: str | None = Field(default=None, max_length=40)
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class SubmitDynamicAnswersRequest(BaseModel):
    answers: dict[str, Any] = Field(default_factory=dict)
