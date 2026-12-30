"""Pydantic v2 DTOs for Phase 6A Intake, Drafts, Evidence & Atomic Grievance Submission."""

from typing import Any

from pydantic import BaseModel, Field


class CreateDraftRequest(BaseModel):
    submission_mode: str = Field(default="GUEST", pattern="^(GUEST|REGISTERED_CITIZEN)$")
    locale: str = Field(default="en", pattern="^(en|hi|mr)$")
    guest_email: str | None = Field(default=None, max_length=254)
    guest_mobile: str | None = Field(default=None, max_length=20)
    payload: dict[str, Any] = Field(default_factory=dict)


class UpdateDraftRequest(BaseModel):
    locale: str | None = Field(default=None, pattern="^(en|hi|mr)$")
    payload: dict[str, Any] = Field(default_factory=dict)


class StructureIntakeRequest(BaseModel):
    """Conversational raw voice/text complaint -> structured draft (pre-submission)."""

    raw_text: str = Field(min_length=4, max_length=5000)
    language: str | None = Field(default=None, pattern="^(en|hi|mr|hinglish)$")
    address: str = Field(default="", max_length=500)
    landmark: str = Field(default="", max_length=240)
    taluka_code: str | None = Field(default=None, max_length=80)
    has_gps: bool = False
    has_evidence: bool = False


class ChatHistoryItem(BaseModel):
    role: str = Field(pattern="^(user|assistant)$")
    text: str = Field(min_length=1, max_length=1500)


class ConversationalChatRequest(BaseModel):
    """Multi-turn conversational AI intake turn (EN/HI/MR/Hinglish)."""

    message: str = Field(min_length=1, max_length=2500)
    language: str = Field(default="en", pattern="^(en|hi|mr|hinglish)$")
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=14)
    collected_text: str = Field(default="", max_length=4000)
    turn_count: int = Field(default=0, ge=0, le=50)
    interview_mode: bool = False
    current_step: str | None = Field(default=None, max_length=40)
    is_logged_in: bool = False
    collected_fields: dict[str, Any] = Field(default_factory=dict)


class SubmitGrievanceRequest(BaseModel):
    draft_id: str = Field(min_length=8, max_length=64)
    title: str = Field(min_length=4, max_length=240)
    description: str = Field(min_length=10, max_length=5000)
    language: str = Field(default="en", pattern="^(en|hi|mr)$")
    category_id: str = Field(min_length=2, max_length=40)
    # Location details
    state_code: str = Field(default="IN-MH", max_length=80)
    district_code: str = Field(default="IN-MH-NANDED", max_length=80)
    taluka_code: str | None = Field(default=None, max_length=80)
    address: str = Field(default="", max_length=500)
    landmark: str = Field(default="", max_length=240)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    # Guest contact (required when submitting without login — ZERO OTP blockage!)
    guest_email: str | None = Field(default=None, max_length=254)
    guest_mobile: str | None = Field(default=None, max_length=20)
    # Optional Extension 01 dynamic schema answers (validated only when V2+ policy bundle is active)
    dynamic_answers: dict[str, Any] = Field(default_factory=dict)
    # 3 mandatory unticked declarations
    accuracy_accepted: bool
    evidence_relevance_accepted: bool
    consequences_accepted: bool
