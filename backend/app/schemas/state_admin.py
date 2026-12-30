"""Pydantic v2 DTOs for Phase 11A: State Admin, Scoped Local Admins & Updates Ticker CRUD."""

from pydantic import BaseModel, Field, field_validator


class CreateLocalAdminRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)  # NEVER trimmed
    is_lead: bool = False
    state_name: str | None = Field(default=None, max_length=80)
    jurisdiction_code: str | None = Field(default=None, max_length=80)
    area_label: str | None = Field(default=None, max_length=120)
    department_id: str | None = Field(default=None, max_length=64)
    work_description: str | None = Field(default=None, max_length=140)
    mobile_number: str | None = Field(default=None, max_length=20)

    @field_validator("display_name")
    @classmethod
    def _validate_display_name(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 2:
            raise ValueError("Display name must contain at least 2 non-space characters.")
        return stripped


class UpdateLocalAdminAssignmentRequest(BaseModel):
    state_name: str | None = Field(default=None, max_length=80)
    jurisdiction_code: str | None = Field(default=None, max_length=80)
    area_label: str | None = Field(default=None, max_length=120)
    department_id: str | None = Field(default=None, max_length=64)
    work_description: str | None = Field(default=None, max_length=140)
    mobile_number: str | None = Field(default=None, max_length=20)
    reason: str = Field(
        default="Updated local officer location and work assignment.", min_length=3, max_length=400
    )


class UpdateLocalAdminStatusRequest(BaseModel):
    account_status: str = Field(pattern="^(ACTIVE|BLOCKED|DEACTIVATED)$")


class CreateAnnouncementRequest(BaseModel):
    message_en: str = Field(min_length=5, max_length=400)
    message_hi: str | None = Field(default=None, max_length=400)
    message_mr: str | None = Field(default=None, max_length=400)
    link_url: str | None = Field(default=None, max_length=300)
    is_pinned: bool = False
    is_active: bool = True
    display_order: int = Field(default=1, ge=1, le=999)

    @field_validator("message_en")
    @classmethod
    def _validate_message_en(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 5:
            raise ValueError("English ticker message must be at least 5 non-space characters.")
        return stripped


class UpdateAnnouncementRequest(BaseModel):
    message_en: str | None = Field(default=None, min_length=5, max_length=400)
    message_hi: str | None = Field(default=None, max_length=400)
    message_mr: str | None = Field(default=None, max_length=400)
    link_url: str | None = Field(default=None, max_length=300)
    is_pinned: bool | None = None
    is_active: bool | None = None
    display_order: int | None = Field(default=None, ge=1, le=999)
    expected_version: int = Field(ge=1)

    @field_validator("message_en")
    @classmethod
    def _validate_optional_message_en(cls, v: str | None) -> str | None:
        if v is None:
            return None
        stripped = v.strip()
        if len(stripped) < 5:
            raise ValueError("English ticker message must be at least 5 non-space characters.")
        return stripped
