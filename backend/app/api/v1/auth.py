"""FastAPI Phase 5A routes: Auth, 4-Login Model, Email OTP MFA, Sessions & Account Delete."""

import uuid
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_auth
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.core.security import CSRF_COOKIE_NAME, SESSION_COOKIE_NAME, ensure_utc
from app.db.session import get_db
from app.schemas.auth import (
    ChangePasswordRequest,
    CitizenRegisterRequest,
    DeleteAccountConfirmRequest,
    ForgotPasswordRequest,
    GoogleAuthRequest,
    GoogleOnboardingRequest,
    LoginRequest,
    ResendOtpRequest,
    ResetPasswordRequest,
    VerifyOtpRequest,
)
from app.services import auth_service
from app.services.captcha_service import verify_captcha_if_enabled

auth_router = APIRouter(prefix="/auth", tags=["auth"])
account_router = APIRouter(prefix="/account", tags=["account"])

DbDep = Annotated[Session, Depends(get_db)]
AuthDep = Annotated[AuthContext, Depends(require_auth)]


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


def _set_auth_cookies(response: Response, issued: auth_service.IssuedSession) -> None:
    settings = get_settings()
    max_age = max(
        60,
        int(
            (
                ensure_utc(issued.session.expires_at)  # type: ignore[operator]
                - ensure_utc(issued.session.issued_at)
            ).total_seconds()
        ),
    )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=issued.raw_token,
        max_age=max_age,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )
    response.set_cookie(
        key=CSRF_COOKIE_NAME,
        value=issued.csrf_token,
        max_age=max_age,
        httponly=False,  # Readable by JS for X-CSRF-Token double-submit header
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


def _is_mobile_bearer(request: Request) -> bool:
    return request.headers.get("x-client-type", "").strip().upper() == "MOBILE_BEARER"


def _attach_session(
    request: Request,
    response: Response,
    data: dict[str, Any],
    issued: auth_service.IssuedSession | None,
) -> None:
    if issued is None:
        return
    if _is_mobile_bearer(request):
        data["session_token"] = issued.raw_token
        data["token_type"] = "bearer"
    else:
        _set_auth_cookies(response, issued)


def _clear_auth_cookies(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )
    response.delete_cookie(
        key=CSRF_COOKIE_NAME,
        path="/",
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )


@auth_router.post("/register", status_code=201)
def register(payload: CitizenRegisterRequest, request: Request, db: DbDep) -> dict[str, Any]:
    verify_captcha_if_enabled(request, action="register")
    data = auth_service.register_citizen(
        db,
        display_name=payload.display_name,
        email=payload.email,
        mobile=payload.mobile,
        password=payload.password,
        confirm_password=payload.confirm_password,
        preferred_language=payload.preferred_language,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Account created. Enter the 6-digit OTP sent to your email to verify.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/login")
def login(payload: LoginRequest, request: Request, db: DbDep) -> JSONResponse:
    # Instant sign-in (no CAPTCHA wait); protected by WAF, rate limit, lockout & Staff OTP MFA.
    data, issued, status_code = auth_service.login_with_password(
        db,
        identifier=payload.identifier,
        password=payload.password,
        door=payload.door,
        device_label=payload.device_label,
        correlation_id=_cid(request),
    )
    msg = (
        "Enter the 6-digit OTP sent to your official email."
        if status_code == 202
        else "Signed in successfully."
    )
    mobile_bearer = _is_mobile_bearer(request)
    if issued is not None and mobile_bearer:
        data["session_token"] = issued.raw_token
        data["token_type"] = "bearer"
    response = JSONResponse(
        status_code=status_code,
        content=make_success_response(
            data=data,
            message=msg,
            correlation_id=_cid(request),
            schema_version=get_settings().schema_version,
        ),
    )
    if issued is not None and not mobile_bearer:
        _set_auth_cookies(response, issued)
    return response


@auth_router.post("/verify-otp")
def verify_otp(
    payload: VerifyOtpRequest,
    request: Request,
    response: Response,
    db: DbDep,
) -> dict[str, Any]:
    data, issued = auth_service.verify_otp_action(
        db,
        email=payload.email,
        purpose_str=payload.purpose,
        otp_code=payload.otp,
        device_label=payload.device_label,
        correlation_id=_cid(request),
    )
    _attach_session(request, response, data, issued)
    return make_success_response(
        data=data,
        message="Verification successful.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/resend-otp")
def resend_otp(payload: ResendOtpRequest, request: Request, db: DbDep) -> dict[str, Any]:
    # Protected by 60s per-email cooldown + 15/min IP rate limit after initial CAPTCHA.
    data = auth_service.resend_otp_code(db, email=payload.email, purpose_str=payload.purpose)
    return make_success_response(
        data=data,
        message="Verification code resent.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/google")
def google_login(
    payload: GoogleAuthRequest,
    request: Request,
    response: Response,
    db: DbDep,
) -> dict[str, Any]:
    data, issued = auth_service.login_with_google(
        db,
        id_token=payload.id_token,
        device_label=payload.device_label,
        correlation_id=_cid(request),
    )
    _attach_session(request, response, data, issued)
    return make_success_response(
        data=data,
        message="Signed in with Google.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/google/onboarding")
def google_onboarding(
    payload: GoogleOnboardingRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = auth_service.complete_google_onboarding(
        db,
        user=ctx.user,
        display_name=payload.display_name,
        mobile=payload.mobile,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Profile completed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, request: Request, db: DbDep) -> dict[str, Any]:
    verify_captcha_if_enabled(request, action="forgot_password")
    data = auth_service.request_forgot_password(db, email=payload.email)
    return make_success_response(
        data=data,
        message=data["message"],
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, request: Request, db: DbDep) -> dict[str, Any]:
    data = auth_service.reset_password_with_otp(
        db,
        email=payload.email,
        otp_code=payload.otp,
        new_password=payload.new_password,
        confirm_password=payload.confirm_password,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Password reset successfully. Please sign in.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = auth_service.change_password(
        db,
        user=ctx.user,
        current_session=ctx.session,
        current_password=payload.current_password,
        new_password=payload.new_password,
        confirm_password=payload.confirm_password,
        revoke_other_sessions=payload.revoke_other_sessions,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Password updated successfully.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.get("/me")
def get_me(request: Request, ctx: AuthDep, db: DbDep) -> dict[str, Any]:
    return make_success_response(
        data={
            "user": auth_service.build_user_profile(db, ctx.user),
            "csrf_token": ctx.csrf_token,
        },
        message="Session active.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.get("/sessions")
def list_sessions(request: Request, ctx: AuthDep, db: DbDep) -> dict[str, Any]:
    items = auth_service.list_active_sessions(
        db,
        user_id=ctx.user.id,
        current_session_id=ctx.session.id,
    )
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Active sessions loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


# NOTE: /sessions/others MUST be declared before /sessions/{session_id}
@auth_router.delete("/sessions/others")
def revoke_other_sessions(request: Request, ctx: AuthDep, db: DbDep) -> dict[str, Any]:
    data = auth_service.revoke_other_sessions(
        db,
        user_id=ctx.user.id,
        current_session_id=ctx.session.id,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Other devices signed out.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.delete("/sessions/{session_id}")
def revoke_session(session_id: str, request: Request, ctx: AuthDep, db: DbDep) -> dict[str, Any]:
    try:
        parsed_id = uuid.UUID(session_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid session ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    data = auth_service.revoke_session_by_id(
        db,
        user_id=ctx.user.id,
        session_id=parsed_id,
        correlation_id=_cid(request),
    )
    return make_success_response(
        data=data,
        message="Session revoked.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@auth_router.post("/logout")
def logout(request: Request, response: Response, ctx: AuthDep, db: DbDep) -> dict[str, Any]:
    ctx.session.revoked_at = datetime.now(UTC)
    ctx.session.revoked_reason = "USER_LOGOUT"
    db.commit()
    _clear_auth_cookies(response)
    return make_success_response(
        data={"logged_out": True},
        message="Signed out.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@account_router.post("/delete/request-otp")
def request_account_delete_otp(request: Request, ctx: AuthDep, db: DbDep) -> dict[str, Any]:
    data = auth_service.request_delete_account_otp(db, user=ctx.user)
    return make_success_response(
        data=data,
        message="Deletion confirmation OTP sent to your email.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@account_router.delete("")
def delete_account(
    payload: DeleteAccountConfirmRequest,
    request: Request,
    response: Response,
    ctx: AuthDep,
    db: DbDep,
) -> dict[str, Any]:
    data = auth_service.confirm_delete_account(
        db,
        user=ctx.user,
        otp_code=payload.otp,
        reason=payload.reason,
        correlation_id=_cid(request),
    )
    _clear_auth_cookies(response)
    return make_success_response(
        data=data,
        message="Your account has been deactivated and personal details removed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
