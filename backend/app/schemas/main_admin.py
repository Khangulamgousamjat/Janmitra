"""Pydantic v2 DTOs for Phase 12A: Developer Main Admin (SA-01..05, DEV-01..06)."""

from pydantic import BaseModel, Field, field_validator


class CreateManagedUserRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)  # NEVER trimmed
    role_code: str = Field(pattern="^(citizen|district_municipal_admin|state_admin)$")
    is_lead: bool = False
    state_name: str | None = Field(default=None, max_length=80)
    jurisdiction_code: str | None = Field(default=None, max_length=80)
    area_label: str | None = Field(default=None, max_length=120)
    department_id: str | None = Field(default=None, max_length=64)
    work_description: str | None = Field(default=None, max_length=140)
    mobile_number: str | None = Field(default=None, max_length=20)
    reason: str = Field(
        default="Provisioned by Developer Main Admin.", min_length=3, max_length=400
    )

    @field_validator("display_name", "reason")
    @classmethod
    def _non_blank(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 2:
            raise ValueError("Value must contain non-space characters.")
        return stripped


class UpdateManagedUserAssignmentRequest(BaseModel):
    state_name: str | None = Field(default=None, max_length=80)
    jurisdiction_code: str | None = Field(default=None, max_length=80)
    area_label: str | None = Field(default=None, max_length=120)
    department_id: str | None = Field(default=None, max_length=64)
    work_description: str | None = Field(default=None, max_length=140)
    mobile_number: str | None = Field(default=None, max_length=20)
    reason: str = Field(
        default="Updated officer location and work assignment.", min_length=3, max_length=400
    )

    @field_validator("reason")
    @classmethod
    def _non_blank_reason(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 3:
            raise ValueError("Reason must be at least 3 non-space characters.")
        return stripped


class UpdateManagedUserStatusRequest(BaseModel):
    account_status: str = Field(pattern="^(ACTIVE|BLOCKED|DEACTIVATED)$")
    reason: str = Field(min_length=3, max_length=400)

    @field_validator("reason")
    @classmethod
    def _non_blank_reason(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 3:
            raise ValueError("Reason must be at least 3 non-space characters.")
        return stripped


class UpdateManagedUserRoleRequest(BaseModel):
    role_code: str = Field(pattern="^(citizen|district_municipal_admin|state_admin)$")
    reason: str = Field(min_length=3, max_length=400)

    @field_validator("reason")
    @classmethod
    def _non_blank_reason(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 3:
            raise ValueError("Reason must be at least 3 non-space characters.")
        return stripped


class UpsertPermissionOverrideRequest(BaseModel):
    user_id: str = Field(min_length=10, max_length=64)
    permission_code: str = Field(min_length=3, max_length=100)
    granted: bool
    reason: str = Field(min_length=5, max_length=400)

    @field_validator("reason")
    @classmethod
    def _non_blank_reason(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 5:
            raise ValueError("Reason must be at least 5 non-space characters.")
        return stripped


class CreateCategoryPolicyVersionRequest(BaseModel):
    sla_days: int = Field(ge=1, le=365)
    sensitive: bool
    identity_hiding: bool
    default_priority: str = Field(pattern="^(LOW|MEDIUM|HIGH|CRITICAL)$")
    auto_resolution_allowed: bool = False
    policy_note: str | None = Field(default=None, max_length=500)
    reason: str = Field(min_length=5, max_length=400)

    @field_validator("reason")
    @classmethod
    def _non_blank_reason(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 5:
            raise ValueError("Reason must be at least 5 non-space characters.")
        return stripped


class UpdatePortalAssetRequest(BaseModel):
    asset_path: str | None = Field(default=None, min_length=1, max_length=255)
    alt_text_en: str | None = Field(default=None, min_length=2, max_length=200)
    alt_text_hi: str | None = Field(default=None, max_length=200)
    alt_text_mr: str | None = Field(default=None, max_length=200)
    authorised_for_prod: bool | None = None
    is_active: bool | None = None

    @field_validator("alt_text_en")
    @classmethod
    def _non_blank_alt(cls, v: str | None) -> str | None:
        if v is None:
            return None
        stripped = v.strip()
        if len(stripped) < 2:
            raise ValueError("Alt text must be at least 2 non-space characters.")
        return stripped


class UpdatePortalLeadershipRequest(BaseModel):
    office_en: str | None = Field(default=None, min_length=2, max_length=160)
    office_hi: str | None = Field(default=None, max_length=160)
    office_mr: str | None = Field(default=None, max_length=160)
    leader_name: str | None = Field(default=None, min_length=2, max_length=160)
    organization_en: str | None = Field(default=None, min_length=2, max_length=160)
    portrait_asset_path: str | None = Field(default=None, min_length=1, max_length=255)
    authorised_for_prod: bool | None = None
    is_active: bool | None = None

    @field_validator("office_en", "leader_name", "organization_en")
    @classmethod
    def _non_blank_leader_fields(cls, v: str | None) -> str | None:
        if v is None:
            return None
        stripped = v.strip()
        if len(stripped) < 2:
            raise ValueError("Value must be at least 2 non-space characters.")
        return stripped


class RecordTechIncidentRequest(BaseModel):
    title: str = Field(min_length=4, max_length=160)
    severity: str = Field(pattern="^(INFO|WARN|HIGH|CRITICAL)$")
    summary: str = Field(min_length=5, max_length=800)
    cert_in_reported: bool = False

    @field_validator("title", "summary")
    @classmethod
    def _non_blank_incident_fields(cls, v: str) -> str:
        stripped = v.strip()
        if len(stripped) < 4:
            raise ValueError("Field must contain non-space characters.")
        return stripped
