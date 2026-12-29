"""Pydantic v2 DTOs for Extension 04: Field Verification & Anti-Spoofing."""

from pydantic import BaseModel, Field


class AnalyzeExistingEvidenceRequest(BaseModel):
    before_evidence_id: str | None = None
    after_evidence_id: str | None = None
    # Optional metadata hints (when browser/messaging apps strip EXIF tags)
    before_captured_at: str | None = Field(default=None, max_length=64)
    after_captured_at: str | None = Field(default=None, max_length=64)
    after_latitude: float | None = Field(default=None, ge=-90, le=90)
    after_longitude: float | None = Field(default=None, ge=-180, le=180)


class HumanVerificationReviewRequest(BaseModel):
    decision: str = Field(
        ..., pattern="^(APPROVED_REPAIR|MORE_EVIDENCE_REQUESTED|REJECTED_REDO)$"
    )
    reason: str = Field(..., min_length=5, max_length=1000)


class DemoCompareRequest(BaseModel):
    suspicious_mode: str = Field(
        default="REUSED", pattern="^(REUSED|CROPPED|WRONG_LOCATION)$"
    )
