"""Pydantic v2 DTOs for Phase 9: Workflow State Machine, Assignments, Clarifications & SLA."""

from pydantic import BaseModel, Field


class AssignGrievanceRequest(BaseModel):
    assignee_user_id: str = Field(min_length=8, max_length=64)
    assignment_type: str = Field(default="PRIMARY", pattern="^(PRIMARY|ASSISTING)$")
    reason: str = Field(min_length=3, max_length=500)
    expected_version: int = Field(ge=1)


class StaffActionRequest(BaseModel):
    action: str = Field(
        pattern="^(START_REVIEW|START_WORK|RECOMMEND_REJECTION|REJECT|RESOLVE|CLOSE|REOPEN)$"
    )
    reason: str = Field(default="", max_length=1000)
    expected_version: int = Field(ge=1)
    require_verification: bool = False


class CreateClarificationRequest(BaseModel):
    question: str = Field(min_length=5, max_length=1000)


class CreateInternalNoteRequest(BaseModel):
    body: str = Field(min_length=2, max_length=2000)
