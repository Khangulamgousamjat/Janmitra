"""Phase 12A FastAPI routes: Developer Main Admin (SA-01..05, DEV-01..06).

Hard boundaries:
- Strictly restricted to RoleCode.DEVELOPER_MAIN_ADMIN (403 for all other roles).
- Cannot delete/truncate audit_events, security_events, data_access_events, or grievances
  (explicit DELETE attempts return 403 and log TAMPER_ATTEMPT_BLOCKED SecurityEvent).
- Self-privilege escalation, self-block, self-role-change, and weakening immutable sensitive
  categories are strictly blocked (403/422).
- Never reports unconfigured integrations (SMTP, LLM, Whisper, pgvector, Langfuse) as live.
"""

import csv
import io
import time
import uuid
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Any
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import AuthContext, require_permissions, require_roles
from app.api.v1.public import invalidate_public_ref_cache
from app.core.config import get_settings
from app.core.envelope import make_success_response
from app.core.errors import AppError, ErrorCode
from app.core.security import (
    ensure_utc,
    hash_password,
    is_valid_email,
    normalize_email,
    validate_password_policy,
)
from app.db.enums import (
    AccountStatus,
    ActorType,
    AuthProvider,
    PriorityLevel,
    RoleCode,
    SlaState,
)
from app.db.session import get_db
from app.models.ai import AiRun, HistoricalCaseEmbedding
from app.models.governance import (
    AuditEvent,
    DataAccessEvent,
    PortalAnnouncement,
    PortalAsset,
    PortalLeadership,
    RetentionJob,
    SecurityEvent,
)
from app.models.grievance import Grievance, SlaInstance
from app.models.identity import (
    AuthIdentity,
    Department,
    Permission,
    Role,
    RolePermission,
    User,
    UserPermissionOverride,
    UserRoleAssignment,
)
from app.models.identity import (
    Session as DbSession,
)
from app.models.reference import (
    Category,
    CategoryPolicyVersion,
    DatasetImportBatch,
    DemoHistoricalGrievance,
)
from app.models.workflow import Escalation
from app.schemas.main_admin import (
    CreateCategoryPolicyVersionRequest,
    CreateManagedUserRequest,
    RecordTechIncidentRequest,
    UpdateManagedUserAssignmentRequest,
    UpdateManagedUserRoleRequest,
    UpdateManagedUserStatusRequest,
    UpdatePortalAssetRequest,
    UpdatePortalLeadershipRequest,
    UpsertPermissionOverrideRequest,
)
from app.services.auth_service import resolve_primary_role
from app.services.staff_assignment_service import (
    apply_staff_assignment,
    apply_staff_mobile,
    format_mobile_local,
    load_staff_assignments_map,
)

main_admin_router = APIRouter(tags=["main_admin"])

DbDep = Annotated[Session, Depends(get_db)]
MainRoleDep = Annotated[AuthContext, Depends(require_roles(RoleCode.DEVELOPER_MAIN_ADMIN))]
GlobalAcctDep = Annotated[
    AuthContext,
    Depends(require_roles(RoleCode.DEVELOPER_MAIN_ADMIN)),
    Depends(require_permissions("account.global.manage")),
]
PolicyDep = Annotated[
    AuthContext,
    Depends(require_roles(RoleCode.DEVELOPER_MAIN_ADMIN)),
    Depends(require_permissions("policy.config.manage")),
]
AssetsDep = Annotated[
    AuthContext,
    Depends(require_roles(RoleCode.DEVELOPER_MAIN_ADMIN)),
    Depends(require_permissions("portal.assets.manage")),
]
AuditReadDep = Annotated[
    AuthContext,
    Depends(require_roles(RoleCode.DEVELOPER_MAIN_ADMIN)),
    Depends(require_permissions("audit.read")),
]
OpsDep = Annotated[
    AuthContext,
    Depends(require_roles(RoleCode.DEVELOPER_MAIN_ADMIN)),
    Depends(require_permissions("platform.ops.manage")),
]

_MAIN_ONLY_PERMS = frozenset({"platform.ops.manage", "account.global.manage"})
_LEAD_OVERRIDE_PERMS = (
    "grievance.assign",
    "grievance.reject.approve",
    "grievance.verify.completion",
    "grievance.incident.manage",
    "stats.scope.read",
    "account.local.manage",
    "audit.read",
)


def _cid(request: Request) -> str:
    return getattr(request.state, "correlation_id", "unknown")


def _parse_uuid(raw: str, label: str) -> uuid.UUID:
    try:
        return uuid.UUID(raw)
    except ValueError as exc:
        raise AppError(
            message=f"Invalid {label}.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc


def _sanitize_safe_path_or_https(raw: str, field_label: str) -> str:
    cleaned = raw.strip()
    if not cleaned or any(ch.isspace() or ord(ch) < 32 or ord(ch) == 127 for ch in cleaned):
        raise AppError(
            message=f"{field_label} must not be empty or contain spaces/control characters.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if cleaned.startswith("https://"):
        parsed = urlparse(cleaned)
        if parsed.scheme == "https" and parsed.netloc and "@" not in parsed.netloc:
            return cleaned
        raise AppError(
            message=f"{field_label} https:// URL must include a valid host without user info.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if cleaned.startswith("/") and not cleaned.startswith("//") and "\\" not in cleaned:
        return cleaned
    raise AppError(
        message=f"{field_label} must be a safe internal path (/) or https:// URL.",
        error_code=ErrorCode.VALIDATION_ERROR,
        status_code=422,
    )


def _csv_safe(val: Any) -> str:
    s = "" if val is None else str(val)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


def _revoke_user_sessions(db: Session, user_id: uuid.UUID) -> int:
    now = datetime.now(UTC)
    sessions = db.scalars(
        select(DbSession).where(DbSession.user_id == user_id, DbSession.revoked_at.is_(None))
    ).all()
    for sess in sessions:
        sess.revoked_at = now
    return len(sessions)


# ---------------------------------------------------------------------------
# SA-01: System Overview
# ---------------------------------------------------------------------------


@main_admin_router.get("/admin/main/overview")
def main_admin_overview(request: Request, db: DbDep, ctx: MainRoleDep) -> dict[str, Any]:
    settings = get_settings()
    role_rows = db.execute(select(Role.id, Role.code)).all()
    role_by_id = {rid: code for rid, code in role_rows}
    assignments = db.execute(
        select(UserRoleAssignment.role_id, func.count(UserRoleAssignment.id))
        .where(UserRoleAssignment.status == "ACTIVE")
        .group_by(UserRoleAssignment.role_id)
    ).all()
    role_counts = {rc.value: 0 for rc in RoleCode}
    for rid, cnt in assignments:
        rc = role_by_id.get(rid)
        if rc is not None:
            role_counts[rc.value] = int(cnt)

    recent_audit = db.scalars(
        select(AuditEvent).order_by(AuditEvent.occurred_at.desc()).limit(10)
    ).all()
    recent_sec = db.scalars(
        select(SecurityEvent).order_by(SecurityEvent.occurred_at.desc()).limit(6)
    ).all()

    kpi_row = db.execute(
        select(
            select(func.count(Grievance.id)).scalar_subquery(),
            select(func.count(User.id)).scalar_subquery(),
            select(func.count(Department.id)).scalar_subquery(),
            select(func.count(Category.id)).scalar_subquery(),
            select(func.count(PortalAnnouncement.id))
            .where(PortalAnnouncement.is_active.is_(True))
            .scalar_subquery(),
            select(func.count(Escalation.id))
            .where(Escalation.status == "OPEN")
            .scalar_subquery(),
            select(func.count(SlaInstance.id))
            .where(SlaInstance.state == SlaState.BREACHED)
            .scalar_subquery(),
            select(func.count(AiRun.id)).scalar_subquery(),
            select(func.count(AuditEvent.id)).scalar_subquery(),
            select(func.count(SecurityEvent.id)).scalar_subquery(),
        )
    ).one()

    return make_success_response(
        data={
            "role": ctx.role.value,
            "permissions": ctx.permissions,
            "app_profile": settings.app_profile,
            "app_version": settings.app_version,
            "observability_configured": settings.observability_configured,
            "kpis": {
                "total_grievances": int(kpi_row[0] or 0),
                "total_users": int(kpi_row[1] or 0),
                "citizens": role_counts[RoleCode.CITIZEN.value],
                "local_admins": role_counts[RoleCode.DISTRICT_MUNICIPAL_ADMIN.value],
                "state_admins": role_counts[RoleCode.STATE_ADMIN.value],
                "main_admins": role_counts[RoleCode.DEVELOPER_MAIN_ADMIN.value],
                "departments": int(kpi_row[2] or 0),
                "categories": int(kpi_row[3] or 0),
                "active_announcements": int(kpi_row[4] or 0),
                "open_escalations": int(kpi_row[5] or 0),
                "breached_slas": int(kpi_row[6] or 0),
                "ai_runs": int(kpi_row[7] or 0),
                "audit_events": int(kpi_row[8] or 0),
                "security_events": int(kpi_row[9] or 0),
            },
            "recent_audit": [
                {
                    "id": str(ev.id),
                    "action": ev.action,
                    "actor_type": ev.actor_type.value,
                    "entity_type": ev.entity_type,
                    "outcome": ev.outcome,
                    "occurred_at": ensure_utc(ev.occurred_at).isoformat(),  # type: ignore[union-attr]
                }
                for ev in recent_audit
            ],
            "recent_security": [
                {
                    "id": str(ev.id),
                    "event_type": ev.event_type,
                    "severity": ev.severity,
                    "occurred_at": ensure_utc(ev.occurred_at).isoformat(),  # type: ignore[union-attr]
                }
                for ev in recent_sec
            ],
        },
        message="Main Admin system overview loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


# ---------------------------------------------------------------------------
# SA-02: Global Account & Role Governance
# ---------------------------------------------------------------------------


@main_admin_router.get("/admin/main/users")
def list_all_users(
    request: Request,
    db: DbDep,
    _ctx: GlobalAcctDep,
    role: Annotated[str | None, Query()] = None,
    status: Annotated[str | None, Query()] = None,
    q: Annotated[str | None, Query(max_length=120)] = None,
) -> dict[str, Any]:
    stmt = select(User)
    if role and role != "all" and role in {rc.value for rc in RoleCode}:
        role_subq = (
            select(UserRoleAssignment.user_id)
            .join(Role, Role.id == UserRoleAssignment.role_id)
            .where(
                UserRoleAssignment.status == "ACTIVE",
                Role.code == RoleCode(role),
            )
        )
        stmt = stmt.where(User.id.in_(role_subq))
    if status and status in {s.value for s in AccountStatus}:
        stmt = stmt.where(User.account_status == AccountStatus(status))
    if q and q.strip():
        needle = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(User.display_name).like(needle),
                func.lower(User.email_normalized).like(needle),
            )
        )
    users = db.scalars(stmt.order_by(User.created_at.desc()).limit(200)).all()
    if not users:
        return make_success_response(
            data={"items": [], "total": 0},
            message="Users loaded.",
            correlation_id=_cid(request),
            schema_version=get_settings().schema_version,
        )

    user_ids = [u.id for u in users]
    role_rows = db.execute(
        select(UserRoleAssignment.user_id, Role.code)
        .join(Role, Role.id == UserRoleAssignment.role_id)
        .where(
            UserRoleAssignment.user_id.in_(user_ids),
            UserRoleAssignment.status == "ACTIVE",
        )
    ).all()
    role_map: dict[uuid.UUID, RoleCode] = {}
    for uid, rc in role_rows:
        role_map.setdefault(uid, rc)
    override_counts = dict(
        db.execute(
            select(UserPermissionOverride.user_id, func.count(UserPermissionOverride.id))
            .where(UserPermissionOverride.user_id.in_(user_ids))
            .group_by(UserPermissionOverride.user_id)
        ).all()
    )
    assignments_map = load_staff_assignments_map(db, user_ids)
    items = [
        {
            "id": str(u.id),
            "display_name": u.display_name,
            "email": u.email_normalized,
            "mobile_e164": u.mobile_e164,
            "mobile_number": format_mobile_local(u.mobile_e164),
            "role_code": role_map.get(u.id, RoleCode.CITIZEN).value,
            "account_status": u.account_status.value,
            "email_verified": u.email_verified_at is not None,
            "override_count": int(override_counts.get(u.id, 0)),
            "created_at": ensure_utc(u.created_at).isoformat(),  # type: ignore[union-attr]
            **assignments_map.get(u.id, {}),
        }
        for u in users
    ]
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Users loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.post("/admin/main/users", status_code=201)
def create_managed_user(
    payload: CreateManagedUserRequest,
    request: Request,
    db: DbDep,
    ctx: GlobalAcctDep,
) -> dict[str, Any]:
    clean_email = normalize_email(payload.email)
    if not is_valid_email(clean_email):
        raise AppError(
            message="Enter a valid email address.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    policy_err = validate_password_policy(payload.password)
    if policy_err:
        raise AppError(message=policy_err, error_code=ErrorCode.VALIDATION_ERROR, status_code=422)
    if db.scalar(select(User).where(User.email_normalized == clean_email)):
        raise AppError(
            message="An account with this email already exists.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )

    role_enum = RoleCode(payload.role_code)
    role_obj = db.scalar(select(Role).where(Role.code == role_enum))
    if not role_obj:
        raise AppError(
            message=f"Role {payload.role_code} is not seeded.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )
    user = User(
        display_name=payload.display_name,
        email_normalized=clean_email,
        password_hash=hash_password(payload.password),
        account_status=AccountStatus.ACTIVE,
        preferred_language="en",
        email_verified_at=datetime.now(UTC) if role_enum != RoleCode.CITIZEN else None,
    )
    db.add(user)
    db.flush()
    db.add(
        AuthIdentity(
            user_id=user.id,
            provider=AuthProvider.EMAIL_PASSWORD,
            provider_subject=clean_email,
        )
    )
    db.add(
        UserRoleAssignment(
            user_id=user.id,
            role_id=role_obj.id,
            assigned_by=ctx.user.id,
            status="ACTIVE",
        )
    )
    if role_enum == RoleCode.DISTRICT_MUNICIPAL_ADMIN and payload.is_lead:
        for perm_code in _LEAD_OVERRIDE_PERMS:
            perm = db.scalar(select(Permission).where(Permission.code == perm_code))
            if perm:
                db.add(
                    UserPermissionOverride(
                        user_id=user.id,
                        permission_id=perm.id,
                        granted=True,
                        granted_by=ctx.user.id,
                        reason="Granted lead admin preset by Developer Main Admin.",
                    )
                )
    mobile_e164: str | None = None
    if role_enum != RoleCode.CITIZEN and payload.mobile_number:
        mobile_e164 = apply_staff_mobile(db, user=user, raw_mobile=payload.mobile_number)
    assignment_data: dict[str, Any] = {}
    if role_enum != RoleCode.CITIZEN and any(
        [
            payload.state_name,
            payload.jurisdiction_code,
            payload.area_label,
            payload.department_id,
            payload.work_description,
        ]
    ):
        assignment_data = apply_staff_assignment(
            db,
            user=user,
            role_enum=role_enum,
            state_name=payload.state_name,
            jurisdiction_code=payload.jurisdiction_code,
            area_label=payload.area_label,
            department_id=payload.department_id,
            work_description=payload.work_description,
        )
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="MAIN_ADMIN_USER_CREATED",
            entity_type="user",
            entity_id=str(user.id),
            after_json={
                "role": role_enum.value,
                "is_lead": payload.is_lead,
                **{k: v for k, v in assignment_data.items() if v is not None},
            },
            reason=payload.reason,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "id": str(user.id),
            "display_name": user.display_name,
            "email": user.email_normalized,
            "mobile_e164": mobile_e164,
            "mobile_number": format_mobile_local(mobile_e164),
            "role_code": role_enum.value,
            "account_status": user.account_status.value,
            **assignment_data,
        },
        message="Managed account created.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.patch("/admin/main/users/{user_id}/assignment")
def update_managed_user_assignment(
    user_id: str,
    payload: UpdateManagedUserAssignmentRequest,
    request: Request,
    db: DbDep,
    ctx: GlobalAcctDep,
) -> dict[str, Any]:
    uid = _parse_uuid(user_id, "user ID")
    target = db.get(User, uid)
    if target is None:
        raise AppError(message="User not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    role_enum = resolve_primary_role(db, target.id)
    if role_enum == RoleCode.CITIZEN:
        raise AppError(
            message="Officer location and work assignments apply only to staff accounts.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    before = load_staff_assignments_map(db, [target.id]).get(target.id, {})
    prev_mobile = target.mobile_e164
    new_mobile = prev_mobile
    if payload.mobile_number is not None:
        new_mobile = apply_staff_mobile(db, user=target, raw_mobile=payload.mobile_number)
    after = apply_staff_assignment(
        db,
        user=target,
        role_enum=role_enum,
        state_name=payload.state_name,
        jurisdiction_code=payload.jurisdiction_code,
        area_label=payload.area_label,
        department_id=payload.department_id,
        work_description=payload.work_description,
    )
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="MAIN_ADMIN_ASSIGNMENT_UPDATED",
            entity_type="user",
            entity_id=str(target.id),
            before_json={
                **{k: v for k, v in before.items() if v is not None},
                **({"mobile_e164": prev_mobile} if prev_mobile else {}),
            },
            after_json={
                **{k: v for k, v in after.items() if v is not None},
                **({"mobile_e164": new_mobile} if new_mobile else {}),
            },
            reason=payload.reason,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "id": str(target.id),
            "mobile_e164": new_mobile,
            "mobile_number": format_mobile_local(new_mobile),
            **after,
        },
        message="Officer location and work assignment updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.patch("/admin/main/users/{user_id}/status")
def update_managed_user_status(
    user_id: str,
    payload: UpdateManagedUserStatusRequest,
    request: Request,
    db: DbDep,
    ctx: GlobalAcctDep,
) -> dict[str, Any]:
    uid = _parse_uuid(user_id, "user ID")
    if uid == ctx.user.id and payload.account_status != "ACTIVE":
        raise AppError(
            message="You cannot block or deactivate your own active Main Admin account.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    target = db.get(User, uid)
    if target is None:
        raise AppError(message="User not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    prev = target.account_status.value
    next_status = AccountStatus(payload.account_status)
    target.account_status = next_status
    revoked = 0
    if next_status in {AccountStatus.BLOCKED, AccountStatus.DEACTIVATED}:
        revoked = _revoke_user_sessions(db, target.id)
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="MAIN_ADMIN_USER_STATUS_UPDATED",
            entity_type="user",
            entity_id=str(target.id),
            before_json={"account_status": prev},
            after_json={"account_status": next_status.value, "revoked_sessions": revoked},
            reason=payload.reason,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "id": str(target.id),
            "account_status": next_status.value,
            "revoked_sessions": revoked,
        },
        message="Account status updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.patch("/admin/main/users/{user_id}/role")
def update_managed_user_role(
    user_id: str,
    payload: UpdateManagedUserRoleRequest,
    request: Request,
    db: DbDep,
    ctx: GlobalAcctDep,
) -> dict[str, Any]:
    uid = _parse_uuid(user_id, "user ID")
    if uid == ctx.user.id:
        raise AppError(
            message="Self-role modification is blocked.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    target = db.get(User, uid)
    if target is None:
        raise AppError(message="User not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    prev_role = resolve_primary_role(db, target.id)
    if prev_role == RoleCode.DEVELOPER_MAIN_ADMIN:
        raise AppError(
            message="Cannot demote a Developer Main Admin via this endpoint.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    new_role_enum = RoleCode(payload.role_code)
    new_role = db.scalar(select(Role).where(Role.code == new_role_enum))
    if not new_role:
        raise AppError(
            message="Target role not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    existing_assignments = db.scalars(
        select(UserRoleAssignment).where(
            UserRoleAssignment.user_id == target.id,
            UserRoleAssignment.status == "ACTIVE",
        )
    ).all()
    for assign in existing_assignments:
        assign.status = "REVOKED"
    db.add(
        UserRoleAssignment(
            user_id=target.id,
            role_id=new_role.id,
            assigned_by=ctx.user.id,
            status="ACTIVE",
        )
    )
    revoked = _revoke_user_sessions(db, target.id)
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="MAIN_ADMIN_USER_ROLE_UPDATED",
            entity_type="user",
            entity_id=str(target.id),
            before_json={"role_code": prev_role.value},
            after_json={"role_code": new_role_enum.value, "revoked_sessions": revoked},
            reason=payload.reason,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "id": str(target.id),
            "role_code": new_role_enum.value,
            "revoked_sessions": revoked,
        },
        message="User role updated and old sessions revoked.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.get("/admin/main/users/{user_id}/history")
def managed_user_history(
    user_id: str,
    request: Request,
    db: DbDep,
    _ctx: GlobalAcctDep,
) -> dict[str, Any]:
    uid = _parse_uuid(user_id, "user ID")
    audits = db.scalars(
        select(AuditEvent)
        .where(or_(AuditEvent.entity_id == str(uid), AuditEvent.actor_id == uid))
        .order_by(AuditEvent.occurred_at.desc())
        .limit(40)
    ).all()
    sec = db.scalars(
        select(SecurityEvent)
        .where(SecurityEvent.user_id == uid)
        .order_by(SecurityEvent.occurred_at.desc())
        .limit(20)
    ).all()
    return make_success_response(
        data={
            "audit_events": [
                {
                    "id": str(e.id),
                    "action": e.action,
                    "reason": e.reason,
                    "outcome": e.outcome,
                    "before_json": e.before_json,
                    "after_json": e.after_json,
                    "occurred_at": ensure_utc(e.occurred_at).isoformat(),  # type: ignore[union-attr]
                }
                for e in audits
            ],
            "security_events": [
                {
                    "id": str(s.id),
                    "event_type": s.event_type,
                    "severity": s.severity,
                    "occurred_at": ensure_utc(s.occurred_at).isoformat(),  # type: ignore[union-attr]
                }
                for s in sec
            ],
        },
        message="User history loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


# ---------------------------------------------------------------------------
# SA-03: RBAC & Permission Flags Manager
# ---------------------------------------------------------------------------


@main_admin_router.get("/admin/main/rbac")
def get_rbac_matrix(request: Request, db: DbDep, _ctx: PolicyDep) -> dict[str, Any]:
    roles = db.scalars(select(Role).order_by(Role.code.asc())).all()
    perms = db.scalars(select(Permission).order_by(Permission.code.asc())).all()
    role_perms = db.execute(select(RolePermission.role_id, RolePermission.permission_id)).all()
    rp_map: dict[uuid.UUID, set[uuid.UUID]] = {}
    for rid, pid in role_perms:
        rp_map.setdefault(rid, set()).add(pid)
    perm_by_id = {p.id: p.code for p in perms}

    overrides = db.scalars(
        select(UserPermissionOverride).order_by(UserPermissionOverride.updated_at.desc()).limit(100)
    ).all()
    u_ids = {o.user_id for o in overrides}
    user_map = (
        {
            u.id: (u.display_name, u.email_normalized)
            for u in db.scalars(select(User).where(User.id.in_(u_ids))).all()
        }
        if u_ids
        else {}
    )

    return make_success_response(
        data={
            "roles": [
                {
                    "code": r.code.value,
                    "name": r.name,
                    "permissions": sorted(perm_by_id[pid] for pid in rp_map.get(r.id, set())),
                }
                for r in roles
            ],
            "permissions": [
                {"code": p.code, "resource": p.resource, "description": p.description}
                for p in perms
            ],
            "overrides": [
                {
                    "id": str(o.id),
                    "user_id": str(o.user_id),
                    "user_name": user_map.get(o.user_id, ("Unknown", ""))[0],
                    "user_email": user_map.get(o.user_id, ("", ""))[1],
                    "permission_code": perm_by_id.get(o.permission_id, ""),
                    "granted": o.granted,
                    "reason": o.reason,
                }
                for o in overrides
            ],
        },
        message="RBAC matrix loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.post("/admin/main/rbac/overrides", status_code=201)
def upsert_permission_override(
    payload: UpsertPermissionOverrideRequest,
    request: Request,
    db: DbDep,
    ctx: PolicyDep,
) -> dict[str, Any]:
    target_uid = _parse_uuid(payload.user_id, "user ID")
    if target_uid == ctx.user.id:
        raise AppError(
            message="Self-privilege modification is blocked.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    target = db.get(User, target_uid)
    if target is None:
        raise AppError(message="User not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    target_role = resolve_primary_role(db, target.id)
    if target_role == RoleCode.DEVELOPER_MAIN_ADMIN:
        raise AppError(
            message="Cannot override permissions on Developer Main Admin accounts.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    if payload.granted and payload.permission_code in _MAIN_ONLY_PERMS:
        raise AppError(
            message=f"Permission '{payload.permission_code}' is reserved for Main Admin only.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    perm = db.scalar(select(Permission).where(Permission.code == payload.permission_code))
    if perm is None:
        raise AppError(
            message=f"Permission '{payload.permission_code}' not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    existing = db.scalar(
        select(UserPermissionOverride).where(
            UserPermissionOverride.user_id == target.id,
            UserPermissionOverride.permission_id == perm.id,
        )
    )
    before_val = {"granted": existing.granted} if existing else None
    if existing:
        existing.granted = payload.granted
        existing.granted_by = ctx.user.id
        existing.reason = payload.reason
        ovr = existing
    else:
        ovr = UserPermissionOverride(
            user_id=target.id,
            permission_id=perm.id,
            granted=payload.granted,
            granted_by=ctx.user.id,
            reason=payload.reason,
        )
        db.add(ovr)
        db.flush()
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="RBAC_OVERRIDE_UPSERTED",
            entity_type="user_permission_override",
            entity_id=str(ovr.id),
            before_json=before_val,
            after_json={
                "target_user_id": str(target.id),
                "permission_code": perm.code,
                "granted": payload.granted,
            },
            reason=payload.reason,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "id": str(ovr.id),
            "user_id": str(target.id),
            "permission_code": perm.code,
            "granted": ovr.granted,
        },
        message="Permission override saved.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.delete("/admin/main/rbac/overrides/{override_id}")
def delete_permission_override(
    override_id: str,
    request: Request,
    db: DbDep,
    ctx: PolicyDep,
) -> dict[str, Any]:
    oid = _parse_uuid(override_id, "override ID")
    ovr = db.get(UserPermissionOverride, oid)
    if ovr is None:
        raise AppError(
            message="Override not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    if ovr.user_id == ctx.user.id:
        raise AppError(
            message="Cannot remove override on your own account.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    if resolve_primary_role(db, ovr.user_id) == RoleCode.DEVELOPER_MAIN_ADMIN:
        raise AppError(
            message="Cannot remove override on a Developer Main Admin account.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    perm_obj = db.get(Permission, ovr.permission_id)
    snap = {
        "user_id": str(ovr.user_id),
        "permission_code": perm_obj.code if perm_obj else str(ovr.permission_id),
        "granted": ovr.granted,
        "reason": ovr.reason,
    }
    db.delete(ovr)
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="RBAC_OVERRIDE_REMOVED",
            entity_type="user_permission_override",
            entity_id=str(oid),
            before_json=snap,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={"deleted": True, "id": str(oid)},
        message="Permission override removed.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


# ---------------------------------------------------------------------------
# SA-04: Master Data, Policy Versions & Portal Assets/Leadership (APR-048)
# ---------------------------------------------------------------------------


@main_admin_router.get("/admin/main/config")
def get_main_config(request: Request, db: DbDep, _ctx: PolicyDep) -> dict[str, Any]:
    settings = get_settings()
    cats = db.scalars(select(Category).order_by(Category.source_category_id.asc())).all()
    pols = db.scalars(
        select(CategoryPolicyVersion)
        .where(CategoryPolicyVersion.effective_to.is_(None))
        .order_by(CategoryPolicyVersion.policy_version.desc())
    ).all()
    pol_by_cat: dict[uuid.UUID, CategoryPolicyVersion] = {}
    for p in pols:
        pol_by_cat.setdefault(p.category_id, p)

    assets = db.scalars(select(PortalAsset).order_by(PortalAsset.asset_key.asc())).all()
    leaders = db.scalars(
        select(PortalLeadership).order_by(PortalLeadership.display_order.asc())
    ).all()

    return make_success_response(
        data={
            "security_posture": {
                "app_profile": settings.app_profile,
                "app_env": settings.app_env,
                "cookie_secure": settings.cookie_secure,
                "cookie_samesite": settings.cookie_samesite,
                "auth_lockout_max_attempts": settings.auth_lockout_max_attempts,
                "auth_lockout_seconds": settings.auth_lockout_seconds,
                "otp_expiry_seconds": settings.otp_expiry_seconds,
                "otp_resend_cooldown_seconds": settings.otp_resend_cooldown_seconds,
                "malware_scan_mode": settings.malware_scan_mode,
            },
            "master_sheet_summary": {
                "source_of_truth": "grievance_category_master.csv",
                "total_categories": len(cats),
                "sensitive_categories": sum(
                    1 for c in cats if c.id in pol_by_cat and pol_by_cat[c.id].sensitive
                ),
                "identity_hiding_categories": sum(
                    1 for c in cats if c.id in pol_by_cat and pol_by_cat[c.id].identity_hiding
                ),
                "auto_resolution_allowed_categories": sum(
                    1
                    for c in cats
                    if c.id in pol_by_cat and pol_by_cat[c.id].auto_resolution_allowed
                ),
                "confidence_threshold": settings.ai_autonomous_min_confidence,
                "autonomous_actions_enabled": settings.ai_autonomous_actions_enabled,
                "sensitive_auto_close_blocked": True,
            },
            "categories": [
                {
                    "id": str(c.id),
                    "source_category_id": c.source_category_id,
                    "category_name": c.category_name,
                    "policy_version": pol_by_cat[c.id].policy_version if c.id in pol_by_cat else 0,
                    "sla_days": pol_by_cat[c.id].sla_days if c.id in pol_by_cat else 0,
                    "sensitive": pol_by_cat[c.id].sensitive if c.id in pol_by_cat else False,
                    "identity_hiding": (
                        pol_by_cat[c.id].identity_hiding if c.id in pol_by_cat else False
                    ),
                    "default_priority": (
                        pol_by_cat[c.id].default_priority.value
                        if c.id in pol_by_cat
                        else PriorityLevel.MEDIUM.value
                    ),
                    "auto_resolution_allowed": (
                        pol_by_cat[c.id].auto_resolution_allowed if c.id in pol_by_cat else False
                    ),
                }
                for c in cats
            ],
            "portal_assets": [
                {
                    "asset_key": a.asset_key,
                    "asset_path": a.asset_path,
                    "alt_text_en": a.alt_text_en,
                    "alt_text_hi": a.alt_text_hi,
                    "alt_text_mr": a.alt_text_mr,
                    "authorised_for_prod": a.authorised_for_prod,
                    "is_active": a.is_active,
                }
                for a in assets
            ],
            "leadership": [
                {
                    "slot_key": ld.slot_key,
                    "office_en": ld.office_en,
                    "office_hi": ld.office_hi,
                    "office_mr": ld.office_mr,
                    "leader_name": ld.leader_name,
                    "organization_en": ld.organization_en,
                    "portrait_asset_path": ld.portrait_asset_path,
                    "authorised_for_prod": ld.authorised_for_prod,
                    "is_active": ld.is_active,
                }
                for ld in leaders
            ],
        },
        message="Master configuration loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@main_admin_router.post("/admin/main/categories/{category_id}/policy-version", status_code=201)
def create_category_policy_version(
    category_id: str,
    payload: CreateCategoryPolicyVersionRequest,
    request: Request,
    db: DbDep,
    ctx: PolicyDep,
) -> dict[str, Any]:
    cid = _parse_uuid(category_id, "category ID")
    cat = db.get(Category, cid)
    if cat is None:
        raise AppError(
            message="Category not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    current = db.scalar(
        select(CategoryPolicyVersion)
        .where(
            CategoryPolicyVersion.category_id == cat.id,
            CategoryPolicyVersion.effective_to.is_(None),
        )
        .order_by(CategoryPolicyVersion.policy_version.desc())
    )
    # Hard Policy Gate safeguard: cannot weaken sensitive/identity-hiding protection!
    if current and current.sensitive and (not payload.sensitive or payload.auto_resolution_allowed):
        raise AppError(
            message=(
                f"Cannot weaken sensitive policy or enable auto-resolution on "
                f"{cat.source_category_id}."
            ),
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    if current and current.identity_hiding and not payload.identity_hiding:
        raise AppError(
            message=f"Cannot disable identity-hiding protection on {cat.source_category_id}.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    if payload.sensitive and payload.auto_resolution_allowed:
        raise AppError(
            message="Sensitive categories cannot allow auto-resolution.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    now = datetime.now(UTC)
    next_ver = (current.policy_version + 1) if current else 1
    if current:
        current.effective_to = now
    new_pol = CategoryPolicyVersion(
        category_id=cat.id,
        policy_version=next_ver,
        sla_days=payload.sla_days,
        sensitive=payload.sensitive,
        identity_hiding=payload.identity_hiding,
        default_priority=PriorityLevel(payload.default_priority),
        auto_resolution_allowed=payload.auto_resolution_allowed,
        policy_note=payload.policy_note.strip() if payload.policy_note else None,
        effective_from=now,
    )
    db.add(new_pol)
    db.flush()
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="CATEGORY_POLICY_VERSION_CREATED",
            entity_type="category",
            entity_id=cat.source_category_id,
            before_json=(
                {
                    "policy_version": current.policy_version,
                    "sla_days": current.sla_days,
                    "sensitive": current.sensitive,
                }
                if current
                else None
            ),
            after_json={
                "policy_version": next_ver,
                "sla_days": payload.sla_days,
                "sensitive": payload.sensitive,
                "auto_resolution_allowed": payload.auto_resolution_allowed,
            },
            reason=payload.reason,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppError(
            message="Policy version updated concurrently. Reload and retry.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        ) from exc
    invalidate_public_ref_cache("categories")
    return make_success_response(
        data={"category_id": str(cat.id), "policy_version": next_ver},
        message="New immutable category policy version created.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.patch("/admin/main/portal-assets/{asset_key}")
def update_portal_asset(
    asset_key: str,
    payload: UpdatePortalAssetRequest,
    request: Request,
    db: DbDep,
    ctx: AssetsDep,
) -> dict[str, Any]:
    asset = db.scalar(select(PortalAsset).where(PortalAsset.asset_key == asset_key))
    if asset is None:
        raise AppError(
            message="Portal asset not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    before = {"asset_path": asset.asset_path, "is_active": asset.is_active}
    if payload.asset_path is not None:
        asset.asset_path = _sanitize_safe_path_or_https(payload.asset_path, "Asset path")
    if payload.alt_text_en is not None:
        asset.alt_text_en = payload.alt_text_en.strip()
    if payload.alt_text_hi is not None:
        asset.alt_text_hi = payload.alt_text_hi.strip() or None
    if payload.alt_text_mr is not None:
        asset.alt_text_mr = payload.alt_text_mr.strip() or None
    if payload.authorised_for_prod is not None:
        asset.authorised_for_prod = payload.authorised_for_prod
    if payload.is_active is not None:
        asset.is_active = payload.is_active
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="PORTAL_ASSET_UPDATED",
            entity_type="portal_asset",
            entity_id=asset.asset_key,
            before_json=before,
            after_json={
                "asset_path": asset.asset_path,
                "is_active": asset.is_active,
                "authorised_for_prod": asset.authorised_for_prod,
            },
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    invalidate_public_ref_cache("portal-config")
    return make_success_response(
        data={"asset_key": asset.asset_key, "asset_path": asset.asset_path},
        message="Portal asset updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.patch("/admin/main/leadership/{slot_key}")
def update_portal_leadership(
    slot_key: str,
    payload: UpdatePortalLeadershipRequest,
    request: Request,
    db: DbDep,
    ctx: AssetsDep,
) -> dict[str, Any]:
    ld = db.scalar(select(PortalLeadership).where(PortalLeadership.slot_key == slot_key))
    if ld is None:
        raise AppError(
            message="Leadership slot not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    before = {
        "leader_name": ld.leader_name,
        "portrait_asset_path": ld.portrait_asset_path,
        "is_active": ld.is_active,
    }
    if payload.office_en is not None:
        ld.office_en = payload.office_en.strip()
    if payload.office_hi is not None:
        ld.office_hi = payload.office_hi.strip() or None
    if payload.office_mr is not None:
        ld.office_mr = payload.office_mr.strip() or None
    if payload.leader_name is not None:
        ld.leader_name = payload.leader_name.strip()
    if payload.organization_en is not None:
        ld.organization_en = payload.organization_en.strip()
    if payload.portrait_asset_path is not None:
        ld.portrait_asset_path = _sanitize_safe_path_or_https(
            payload.portrait_asset_path, "Portrait path"
        )
    if payload.authorised_for_prod is not None:
        ld.authorised_for_prod = payload.authorised_for_prod
    if payload.is_active is not None:
        ld.is_active = payload.is_active
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="PORTAL_LEADERSHIP_UPDATED",
            entity_type="portal_leadership",
            entity_id=ld.slot_key,
            before_json=before,
            after_json={
                "leader_name": ld.leader_name,
                "portrait_asset_path": ld.portrait_asset_path,
                "is_active": ld.is_active,
            },
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    invalidate_public_ref_cache("portal-config")
    return make_success_response(
        data={"slot_key": ld.slot_key, "leader_name": ld.leader_name},
        message="Leadership card updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


# ---------------------------------------------------------------------------
# SA-05: Immutable Audit, Security & Data Access Logs + Tamper Protection
# ---------------------------------------------------------------------------


@main_admin_router.get("/admin/main/audit-logs")
def list_audit_logs(
    request: Request,
    db: DbDep,
    ctx: AuditReadDep,
    action: Annotated[str | None, Query(max_length=100)] = None,
    entity_type: Annotated[str | None, Query(max_length=80)] = None,
    actor_type: Annotated[str | None, Query(max_length=40)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 80,
) -> dict[str, Any]:
    stmt = select(AuditEvent).order_by(AuditEvent.occurred_at.desc()).limit(limit)
    if action and action.strip():
        stmt = stmt.where(AuditEvent.action.ilike(f"%{action.strip()}%"))
    if entity_type and entity_type.strip():
        stmt = stmt.where(AuditEvent.entity_type == entity_type.strip())
    if actor_type and actor_type.strip():
        normalized = actor_type.strip().upper()
        if normalized == "HUMAN":
            stmt = stmt.where(
                AuditEvent.actor_type.notin_([ActorType.AI_SYSTEM, ActorType.SYSTEM])
            )
        else:
            try:
                stmt = stmt.where(AuditEvent.actor_type == ActorType(normalized))
            except ValueError:
                return make_success_response(
                    data={"items": [], "total": 0},
                    message="Audit logs loaded.",
                    correlation_id=_cid(request),
                    schema_version=get_settings().schema_version,
                )
    rows = db.scalars(stmt).all()
    # Viewing immutable audit logs is itself audited!
    db.add(
        DataAccessEvent(
            actor_id=ctx.user.id,
            subject_type="audit_events",
            subject_id="query",
            access_type="READ",
            purpose_code="AUDIT_LOG_REVIEW",
        )
    )
    db.commit()
    items = []
    for r in rows:
        ts_iso = ensure_utc(r.occurred_at).isoformat()  # type: ignore[union-attr]
        after = r.after_json if isinstance(r.after_json, dict) else {}
        ai_actor_log = None
        if r.actor_type == ActorType.AI_SYSTEM:
            ai_actor_log = after.get("ai_actor_log") or {
                "actor": "AI_SYSTEM",
                "model": str(after.get("model") or "rule-engine-v1"),
                "confidence": float(after.get("confidence", 0.0) or 0.0),
                "timestamp": ts_iso,
                "reasoning": str(r.reason or r.action),
            }
        items.append(
            {
                "id": str(r.id),
                "actor": r.actor_type.value,
                "actor_type": r.actor_type.value,
                "actor_id": str(r.actor_id) if r.actor_id else None,
                "action": r.action,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "reason": r.reason,
                "outcome": r.outcome,
                "ai_actor_log": ai_actor_log,
                "before_json": r.before_json,
                "after_json": r.after_json,
                "occurred_at": ts_iso,
            }
        )
    return make_success_response(
        data={
            "items": items,
            "total": len(items),
        },
        message="Audit logs loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.get("/admin/main/security-logs")
def list_security_logs(
    request: Request,
    db: DbDep,
    ctx: AuditReadDep,
    severity: Annotated[str | None, Query(max_length=20)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 80,
) -> dict[str, Any]:
    stmt = select(SecurityEvent).order_by(SecurityEvent.occurred_at.desc()).limit(limit)
    if severity and severity in {"INFO", "WARN", "HIGH", "CRITICAL"}:
        stmt = stmt.where(SecurityEvent.severity == severity)
    sec_rows = db.scalars(stmt).all()
    access_rows = db.scalars(
        select(DataAccessEvent).order_by(DataAccessEvent.occurred_at.desc()).limit(50)
    ).all()
    db.add(
        DataAccessEvent(
            actor_id=ctx.user.id,
            subject_type="security_events",
            subject_id="query",
            access_type="READ",
            purpose_code="SECURITY_LOG_REVIEW",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "security_events": [
                {
                    "id": str(s.id),
                    "event_type": s.event_type,
                    "severity": s.severity,
                    "metadata": s.metadata_safe_json,
                    "occurred_at": ensure_utc(s.occurred_at).isoformat(),  # type: ignore[union-attr]
                }
                for s in sec_rows
            ],
            "data_access_events": [
                {
                    "id": str(d.id),
                    "actor_id": str(d.actor_id),
                    "subject_type": d.subject_type,
                    "access_type": d.access_type,
                    "purpose_code": d.purpose_code,
                    "occurred_at": ensure_utc(d.occurred_at).isoformat(),  # type: ignore[union-attr]
                }
                for d in access_rows
            ],
        },
        message="Security & data access logs loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@main_admin_router.get("/admin/main/audit-logs/export")
def export_audit_logs_csv(request: Request, db: DbDep, ctx: AuditReadDep) -> StreamingResponse:
    rows = db.scalars(select(AuditEvent).order_by(AuditEvent.occurred_at.desc()).limit(500)).all()
    db.add(
        DataAccessEvent(
            actor_id=ctx.user.id,
            subject_type="audit_events",
            subject_id="csv_export",
            access_type="EXPORT",
            purpose_code="AUDIT_COMPLIANCE_EXPORT",
        )
    )
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="AUDIT_LOGS_EXPORTED",
            entity_type="audit_events",
            entity_id="csv_export",
            after_json={"row_count": len(rows)},
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        ["occurred_at", "actor_type", "action", "entity_type", "entity_id", "outcome", "reason"]
    )
    for r in rows:
        writer.writerow(
            [
                _csv_safe(ensure_utc(r.occurred_at).isoformat()),  # type: ignore[union-attr]
                _csv_safe(r.actor_type.value),
                _csv_safe(r.action),
                _csv_safe(r.entity_type),
                _csv_safe(r.entity_id),
                _csv_safe(r.outcome),
                _csv_safe(r.reason or ""),
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="janmitra-audit-logs.csv"'},
    )


def _block_tamper(db: Session, ctx: AuthContext, request: Request, target: str) -> None:
    db.add(
        SecurityEvent(
            user_id=ctx.user.id,
            event_type="TAMPER_ATTEMPT_BLOCKED",
            severity="HIGH",
            metadata_safe_json={"target": target, "method": request.method},
            correlation_id=_cid(request),
        )
    )
    db.commit()
    raise AppError(
        message="Immutable audit logs and official grievance history cannot be deleted.",
        error_code=ErrorCode.FORBIDDEN,
        status_code=403,
    )


@main_admin_router.delete("/admin/main/audit-logs")
def block_delete_all_audit_logs(request: Request, db: DbDep, ctx: MainRoleDep) -> dict[str, Any]:
    _block_tamper(db, ctx, request, "audit_events:all")
    return {}


@main_admin_router.delete("/admin/main/audit-logs/{log_id}")
def block_delete_audit_log(
    log_id: str, request: Request, db: DbDep, ctx: MainRoleDep
) -> dict[str, Any]:
    _block_tamper(db, ctx, request, f"audit_events:{log_id[:40]}")
    return {}


@main_admin_router.delete("/admin/main/grievances/{grievance_id}")
def block_delete_grievance(
    grievance_id: str, request: Request, db: DbDep, ctx: MainRoleDep
) -> dict[str, Any]:
    _block_tamper(db, ctx, request, f"grievances:{grievance_id[:40]}")
    return {}


# ---------------------------------------------------------------------------
# DEV-01..DEV-06: Technical Health, Integrations, Data Ops & Incidents
# ---------------------------------------------------------------------------


@main_admin_router.get("/admin/main/tech/health")
def tech_health_dashboard(request: Request, db: DbDep, _ctx: OpsDep) -> dict[str, Any]:
    settings = get_settings()
    t0 = time.perf_counter()
    db.execute(text("SELECT 1"))
    db_ms = round((time.perf_counter() - t0) * 1000, 2)
    dialect = db.bind.dialect.name if db.bind is not None else "unknown"

    storage_root = Path(settings.storage_local_root)
    storage_ok = storage_root.exists() or storage_root.parent.exists()

    imports = db.scalars(
        select(DatasetImportBatch).order_by(DatasetImportBatch.imported_at.desc()).limit(10)
    ).all()
    retention_jobs = db.scalars(
        select(RetentionJob).order_by(RetentionJob.scheduled_at.desc()).limit(5)
    ).all()
    embed_count = int(db.scalar(select(func.count(HistoricalCaseEmbedding.id))) or 0)
    incidents = db.scalars(
        select(SecurityEvent)
        .where(SecurityEvent.event_type == "TECH_INCIDENT_RECORDED")
        .order_by(SecurityEvent.occurred_at.desc())
        .limit(20)
    ).all()

    return make_success_response(
        data={
            "components": [
                {
                    "name": "FastAPI Backend",
                    "status": "UP",
                    "detail": f"v{settings.app_version} ({settings.app_profile})",
                },
                {
                    "name": "Database Engine",
                    "status": "UP",
                    "detail": f"{dialect} · ping {db_ms} ms",
                },
                {
                    "name": "Email / SMTP",
                    "status": (
                        "CONFIGURED"
                        if settings.smtp_configured
                        else (
                            "MOCK_OUTBOX" if settings.email_provider == "mock_outbox" else "UNSET"
                        )
                    ),
                    "detail": settings.email_provider,
                },
                {
                    "name": "LLM Provider",
                    "status": (
                        "CONFIGURED"
                        if (settings.gemini_api_key or settings.openai_api_key)
                        else "DETERMINISTIC_FALLBACK"
                    ),
                    "detail": settings.llm_provider or "Local deterministic rules active",
                },
                {
                    "name": "Whisper Transcription",
                    "status": (
                        "LOCAL_MODE"
                        if settings.whisper_provider == "local"
                        else (
                            "CONFIGURED"
                            if (settings.groq_api_key or settings.openai_api_key)
                            else "UNSET"
                        )
                    ),
                    "detail": (
                        f"groq ({settings.groq_whisper_model})"
                        if settings.groq_api_key
                        else settings.whisper_provider
                    ),
                },
                {
                    "name": "Private Evidence Storage",
                    "status": "READY" if storage_ok else "CHECK_PATH",
                    "detail": f"{settings.storage_backend} · scan={settings.malware_scan_mode}",
                },
                {
                    "name": "Vector Index (pgvector)",
                    "status": "POSTGRES_READY" if dialect == "postgresql" else "SQLITE_DEMO_MODE",
                    "detail": f"embeddings={embed_count}",
                },
                {
                    "name": "Redis / Job Queue",
                    "status": "NOT_CONFIGURED",
                    "detail": "Running synchronous dev mode",
                },
                {
                    "name": "Observability (Langfuse)",
                    "status": "CONFIGURED" if settings.observability_configured else "UNSET",
                    "detail": (
                        settings.langfuse_host
                        if settings.observability_configured
                        else "Observability not configured"
                    ),
                },
            ],
            "observability_configured": settings.observability_configured,
            "observability_message": (
                "Langfuse connected"
                if settings.observability_configured
                else "Observability not configured"
            ),
            "dataset_imports": [
                {
                    "id": str(b.id),
                    "source_filename": b.source_filename,
                    "dataset_kind": b.dataset_kind,
                    "checksum_prefix": b.sha256_checksum[:12],
                    "rows_total": b.rows_total,
                    "rows_loaded": b.rows_loaded,
                    "rows_quarantined": b.rows_quarantined,
                    "imported_at": ensure_utc(b.imported_at).isoformat(),  # type: ignore[union-attr]
                }
                for b in imports
            ],
            "backup_recovery": {
                "status": "LOCAL_DEV_NO_AUTOMATED_BACKUP_CONFIGURED",
                "retention_job_count": len(retention_jobs),
                "note": "Configure automated PostgreSQL pg_dump/PITR on deployment.",
            },
            "release_info": {
                "app_version": settings.app_version,
                "schema_version": settings.schema_version,
                "app_profile": settings.app_profile,
                "app_env": settings.app_env,
                "cert_in_6h_tracking": True,
            },
            "incidents": [
                {
                    "id": str(i.id),
                    "severity": i.severity,
                    "metadata": i.metadata_safe_json,
                    "occurred_at": ensure_utc(i.occurred_at).isoformat(),  # type: ignore[union-attr]
                }
                for i in incidents
            ],
        },
        message="Technical health & ops snapshot loaded.",
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@main_admin_router.post("/admin/main/tech/vector-reindex")
def trigger_vector_reindex(
    request: Request,
    db: DbDep,
    ctx: OpsDep,
    limit: Annotated[int, Query(ge=1, le=2000)] = 800,
) -> dict[str, Any]:
    from app.services.embedding_service import sync_historical_embeddings

    settings = get_settings()
    sync_result = sync_historical_embeddings(db, limit=limit)
    historical_count = int(db.scalar(select(func.count(DemoHistoricalGrievance.id))) or 0)
    history_embed_count = int(
        db.scalar(
            select(func.count(HistoricalCaseEmbedding.id)).where(
                HistoricalCaseEmbedding.source_dataset == "mock_grievance_history"
            )
        )
        or 0
    )
    live_embed_count = int(
        db.scalar(
            select(func.count(HistoricalCaseEmbedding.id)).where(
                HistoricalCaseEmbedding.source_dataset == "live_grievances"
            )
        )
        or 0
    )
    embedding_count = history_embed_count + live_embed_count
    coverage_pct = (
        round((history_embed_count / historical_count) * 100.0, 1)
        if historical_count > 0
        else 0.0
    )
    mode = str(sync_result.get("mode", "skipped_no_embedding_key"))
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="VECTOR_REINDEX_REQUESTED",
            entity_type="vector_index",
            entity_id="historical_case_embeddings",
            after_json={
                "mode": mode,
                "historical_cases": historical_count,
                "history_embeddings": history_embed_count,
                "live_grievance_embeddings": live_embed_count,
                "coverage_pct": coverage_pct,
                "embedded_new": sync_result.get("embedded_new", 0),
                "skipped_existing": sync_result.get("skipped_existing", 0),
                "failed": sync_result.get("failed", 0),
            },
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={
            "mode": mode,
            "model": sync_result.get("model"),
            "historical_cases": historical_count,
            "embeddings": embedding_count,
            "history_embeddings": history_embed_count,
            "live_grievance_embeddings": live_embed_count,
            "coverage_pct": coverage_pct,
            "embedded_new": sync_result.get("embedded_new", 0),
            "skipped_existing": sync_result.get("skipped_existing", 0),
            "failed": sync_result.get("failed", 0),
        },
        message=(
            "Vector re-index skipped: configure GEMINI_API_KEY or OPENAI_API_KEY."
            if mode == "skipped_no_embedding_key"
            else (
                f"Vector re-index complete: {sync_result.get('embedded_new', 0)} new, "
                f"{sync_result.get('skipped_existing', 0)} cached ({coverage_pct}% coverage)."
            )
        ),
        correlation_id=_cid(request),
        schema_version=settings.schema_version,
    )


@main_admin_router.post("/admin/main/tech/incidents", status_code=201)
def record_tech_incident(
    payload: RecordTechIncidentRequest,
    request: Request,
    db: DbDep,
    ctx: OpsDep,
) -> dict[str, Any]:
    ev = SecurityEvent(
        user_id=ctx.user.id,
        event_type="TECH_INCIDENT_RECORDED",
        severity=payload.severity,
        metadata_safe_json={
            "title": payload.title.strip(),
            "summary": payload.summary.strip(),
            "cert_in_reported": payload.cert_in_reported,
        },
        correlation_id=_cid(request),
    )
    db.add(ev)
    db.flush()
    db.add(
        AuditEvent(
            actor_type=ActorType.DEVELOPER_MAIN_ADMIN,
            actor_id=ctx.user.id,
            action="TECH_INCIDENT_RECORDED",
            entity_type="security_event",
            entity_id=str(ev.id),
            after_json={"title": payload.title.strip(), "severity": payload.severity},
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={"id": str(ev.id), "severity": ev.severity},
        message="Technical incident record saved.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
