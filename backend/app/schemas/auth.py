"""Backend auth schemas (Pydantic v2) for Phase 5A."""

from pydantic import BaseModel, Field


class CitizenRegisterRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=160)
    email: str = Field(min_length=3, max_length=254)
    mobile: str = Field(min_length=10, max_length=20)
    password: str = Field(min_length=1, max_length=128)  # NEVER trimmed
    confirm_password: str = Field(min_length=1, max_length=128)
    preferred_language: str = Field(default="en", pattern="^(en|hi|mr)$")


class VerifyOtpRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    purpose: str = Field(
        pattern="^(SIGNUP|STAFF_LOGIN_MFA|PASSWORD_RESET|CONTACT_CHANGE|ACCOUNT_DELETE)$"
    )
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    device_label: str = Field(default="Web Browser", max_length=120)


class ResendOtpRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    purpose: str = Field(
        pattern="^(SIGNUP|STAFF_LOGIN_MFA|PASSWORD_RESET|CONTACT_CHANGE|ACCOUNT_DELETE)$"
    )


class LoginRequest(BaseModel):
    """Shared login DTO — server resolves role strictly from DB (zero client role trust!)."""

    identifier: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)  # NEVER trimmed
    door: str = Field(default="citizen", pattern="^(citizen|staff)$")
    device_label: str = Field(default="Web Browser", max_length=120)


class GoogleAuthRequest(BaseModel):
    id_token: str = Field(min_length=10, max_length=4096)
    device_label: str = Field(default="Web Browser", max_length=120)


class GoogleOnboardingRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=160)
    mobile: str = Field(min_length=10, max_length=20)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)


class ResetPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(min_length=1, max_length=128)
    confirm_password: str = Field(min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=1, max_length=128)
    confirm_password: str = Field(min_length=1, max_length=128)
    revoke_other_sessions: bool = True


class DeleteAccountConfirmRequest(BaseModel):
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    reason: str = Field(default="", max_length=300)
