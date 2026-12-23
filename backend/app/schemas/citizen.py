"""Pydantic v2 DTOs for Phase 7A: Public Tracking, Citizen Dashboard, 30-Min Edit & Exports."""

from pydantic import BaseModel, Field


class EditGrievanceRequest(BaseModel):
    title: str | None = Field(default=None, min_length=4, max_length=240)
    description: str | None = Field(default=None, min_length=10, max_length=5000)
    expected_version: int = Field(ge=1)


class WithdrawGrievanceRequest(BaseModel):
    reason: str = Field(default="", max_length=500)


class ClarificationReplyRequest(BaseModel):
    response_text: str = Field(min_length=2, max_length=2000)
    language: str = Field(default="en", pattern="^(en|hi|mr)$")


class FeedbackRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


class DisputeRequest(BaseModel):
    reason_text: str = Field(min_length=5, max_length=1000)


class ExportGrievancesRequest(BaseModel):
    public_references: list[str] = Field(min_length=1, max_length=25)


class UpdateProfileRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=160)
    preferred_language: str | None = Field(default=None, pattern="^(en|hi|mr)$")


class LinkGuestGrievanceRequest(BaseModel):
    public_reference: str = Field(min_length=4, max_length=40)
