"""Phase 11A FastAPI routes: State Admin overview, escalations, local admins & Updates Ticker."""

import uuid
from datetime import UTC, datetime
from typing import Annotated, Any
from urllib.parse import urlparse

from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select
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
    AnnouncementScope,
    AuthProvider,
    GrievanceStatus,
    RoleCode,
    SlaState,
)
from app.db.session import get_db
from app.models.governance import AuditEvent, PortalAnnouncement
from app.models.grievance import Grievance, SlaInstance
from app.models.identity import (
    AuthIdentity,
    Department,
    Jurisdiction,
    Permission,
    Role,
    User,
    UserPermissionOverride,
    UserRoleAssignment,
)
from app.models.identity import (
    Session as DbSession,
)
from app.models.workflow import Escalation
from app.schemas.state_admin import (
    CreateAnnouncementRequest,
    CreateLocalAdminRequest,
    UpdateAnnouncementRequest,
    UpdateLocalAdminAssignmentRequest,
    UpdateLocalAdminStatusRequest,
)
from app.services.auth_service import resolve_primary_role
from app.services.staff_assignment_service import (
    apply_staff_assignment,
    apply_staff_mobile,
    format_mobile_local,
    load_staff_assignments_map,
)

state_admin_router = APIRouter(tags=["state_admin"])

DbDep = Annotated[Session, Depends(get_db)]
StateDep = Annotated[
    AuthContext,
    Depends(require_roles(RoleCode.STATE_ADMIN, RoleCode.DEVELOPER_MAIN_ADMIN)),
]
TickerDep = Annotated[AuthContext, Depends(require_permissions("announcements.manage"))]
LocalManageDep = Annotated[AuthContext, Depends(require_permissions("account.district.manage"))]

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


def _actor_for(role: RoleCode) -> ActorType:
    return (
        ActorType.DEVELOPER_MAIN_ADMIN
        if role == RoleCode.DEVELOPER_MAIN_ADMIN
        else ActorType.STATE_ADMIN
    )


def _sanitize_ticker_url(raw: str | None) -> str | None:
    if not raw or not raw.strip():
        return None
    cleaned = raw.strip()
    if any(ch.isspace() or ord(ch) < 32 or ord(ch) == 127 for ch in cleaned):
        raise AppError(
            message="Ticker link must not contain spaces or control characters.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if cleaned.startswith("https://"):
        parsed = urlparse(cleaned)
        if parsed.scheme == "https" and parsed.netloc and "@" not in parsed.netloc:
            return cleaned
        raise AppError(
            message="Ticker https:// link must include a valid host without user info.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    if cleaned.startswith("/") and not cleaned.startswith("//") and "\\" not in cleaned:
        return cleaned
    raise AppError(
        message="Ticker link must be a safe internal path (/) or https:// URL.",
        error_code=ErrorCode.VALIDATION_ERROR,
        status_code=422,
    )


@state_admin_router.get("/admin/state/overview")
def state_overview(request: Request, db: DbDep, ctx: StateDep) -> dict[str, Any]:
    grievances = db.execute(
        select(Grievance.jurisdiction_id, Grievance.department_id, Grievance.status)
    ).all()
    counts = db.execute(
        select(
            select(func.count(Escalation.id))
            .where(Escalation.status == "OPEN")
            .scalar_subquery(),
            select(func.count(SlaInstance.id))
            .where(SlaInstance.state == SlaState.BREACHED)
            .scalar_subquery(),
            select(func.count(PortalAnnouncement.id))
            .where(PortalAnnouncement.is_active.is_(True))
            .scalar_subquery(),
            select(func.count(UserRoleAssignment.id))
            .join(Role, Role.id == UserRoleAssignment.role_id)
            .where(
                Role.code == RoleCode.DISTRICT_MUNICIPAL_ADMIN,
                UserRoleAssignment.status == "ACTIVE",
            )
            .scalar_subquery(),
        )
    ).one()
    open_escalations = int(counts[0] or 0)
    breached_slas = int(counts[1] or 0)
    active_announcements = int(counts[2] or 0)
    local_admin_count = int(counts[3] or 0)

    jur_ids = {jur_id for jur_id, _, _ in grievances if jur_id is not None}
    dept_ids = {dept_id for _, dept_id, _ in grievances if dept_id is not None}
    jur_map = (
        {
            j.id: j.name
            for j in db.scalars(select(Jurisdiction).where(Jurisdiction.id.in_(jur_ids))).all()
        }
        if jur_ids
        else {}
    )
    dept_map = (
        {
            d.id: d.name
            for d in db.scalars(select(Department).where(Department.id.in_(dept_ids))).all()
        }
        if dept_ids
        else {}
    )

    by_area: dict[str, dict[str, Any]] = {}
    by_dept: dict[str, dict[str, Any]] = {}
    for jur_id, dept_id, status in grievances:
        area_key = jur_map.get(jur_id, "Unmapped Area") if jur_id else "Unmapped Area"
        by_area.setdefault(area_key, {"name": area_key, "total": 0, "resolved": 0})
        by_area[area_key]["total"] += 1
        if status in {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED}:
            by_area[area_key]["resolved"] += 1

        dept_key = dept_map.get(dept_id, "Unassigned") if dept_id else "Unassigned"
        by_dept.setdefault(dept_key, {"name": dept_key, "total": 0, "resolved": 0})
        by_dept[dept_key]["total"] += 1
        if status in {GrievanceStatus.RESOLVED, GrievanceStatus.CLOSED}:
            by_dept[dept_key]["resolved"] += 1

    return make_success_response(
        data={
            "role": ctx.role.value,
            "permissions": ctx.permissions,
            "kpis": {
                "total_grievances": len(grievances),
                "open_escalations": open_escalations,
                "breached_slas": breached_slas,
                "active_local_admins": local_admin_count,
                "active_announcements": active_announcements,
            },
            "by_area": sorted(by_area.values(), key=lambda x: x["total"], reverse=True),
            "by_department": sorted(by_dept.values(), key=lambda x: x["total"], reverse=True),
        },
        message="Statewide overview loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.get("/admin/state/bottlenecks")
def state_bottleneck_insights(request: Request, db: DbDep, _ctx: StateDep) -> dict[str, Any]:
    """Supervisor bottleneck insights: history avg vs SLA, chronic recurrence & at-risk queue."""
    from app.services.workflow_service import compute_bottleneck_insights

    data = compute_bottleneck_insights(db)
    return make_success_response(
        data=data,
        message="Predictive bottleneck insights loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.get("/admin/state/escalations")
def list_escalations(request: Request, db: DbDep, _ctx: StateDep) -> dict[str, Any]:
    rows = db.scalars(select(Escalation).order_by(Escalation.detected_at.desc()).limit(50)).all()
    grv_ids = {esc.grievance_id for esc in rows}
    ref_map = (
        {
            gid: pref
            for gid, pref in db.execute(
                select(Grievance.id, Grievance.public_reference).where(Grievance.id.in_(grv_ids))
            ).all()
        }
        if grv_ids
        else {}
    )
    items = [
        {
            "id": str(esc.id),
            "grievance_public_reference": ref_map.get(esc.grievance_id),
            "escalation_type": esc.escalation_type,
            "trigger_rule": esc.trigger_rule,
            "status": esc.status,
            "detected_at": ensure_utc(esc.detected_at).isoformat(),  # type: ignore[union-attr]
        }
        for esc in rows
    ]
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Escalations loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.post("/admin/state/escalations/{escalation_id}/acknowledge")
def acknowledge_escalation(
    escalation_id: str,
    request: Request,
    db: DbDep,
    ctx: StateDep,
) -> dict[str, Any]:
    try:
        eid = uuid.UUID(escalation_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid escalation ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    esc = db.get(Escalation, eid)
    if esc is None:
        raise AppError(
            message="Escalation not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    if esc.status != "OPEN":
        raise AppError(
            message=f"Escalation is already {esc.status}.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )
    esc.status = "ACKNOWLEDGED"
    esc.acknowledged_at = datetime.now(UTC)
    db.add(
        AuditEvent(
            actor_type=_actor_for(ctx.role),
            actor_id=ctx.user.id,
            action="ESCALATION_ACKNOWLEDGED",
            entity_type="escalation",
            entity_id=str(esc.id),
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={"id": str(esc.id), "status": esc.status},
        message="Escalation acknowledged.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.get("/admin/state/local-admins")
def list_local_admins(request: Request, db: DbDep, _ctx: LocalManageDep) -> dict[str, Any]:
    role = db.scalar(select(Role).where(Role.code == RoleCode.DISTRICT_MUNICIPAL_ADMIN))
    if not role:
        return make_success_response(
            data={"items": [], "total": 0},
            message="No local admins found.",
            correlation_id=_cid(request),
            schema_version=get_settings().schema_version,
        )
    user_ids = db.scalars(
        select(UserRoleAssignment.user_id).where(UserRoleAssignment.role_id == role.id)
    ).all()
    users = db.scalars(select(User).where(User.id.in_(user_ids))).all() if user_ids else []
    lead_user_ids: set[uuid.UUID] = set()
    if user_ids:
        assign_perm = db.scalar(select(Permission).where(Permission.code == "grievance.assign"))
        if assign_perm:
            lead_user_ids = set(
                db.scalars(
                    select(UserPermissionOverride.user_id).where(
                        UserPermissionOverride.user_id.in_(user_ids),
                        UserPermissionOverride.permission_id == assign_perm.id,
                        UserPermissionOverride.granted.is_(True),
                    )
                ).all()
            )
    assignments_map = load_staff_assignments_map(db, [u.id for u in users])
    items = [
        {
            "id": str(u.id),
            "display_name": u.display_name,
            "email": u.email_normalized,
            "mobile_e164": u.mobile_e164,
            "mobile_number": format_mobile_local(u.mobile_e164),
            "account_status": u.account_status.value,
            "is_lead": u.id in lead_user_ids,
            **assignments_map.get(u.id, {}),
        }
        for u in users
    ]
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Local admins loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.post("/admin/state/local-admins", status_code=201)
def create_local_admin(
    payload: CreateLocalAdminRequest,
    request: Request,
    db: DbDep,
    ctx: LocalManageDep,
) -> dict[str, Any]:
    clean_email = normalize_email(payload.email)
    if not is_valid_email(clean_email):
        raise AppError(
            message="Enter a valid official email.",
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

    role = db.scalar(select(Role).where(Role.code == RoleCode.DISTRICT_MUNICIPAL_ADMIN))
    if not role:
        raise AppError(
            message="Role district_municipal_admin is not seeded.",
            error_code=ErrorCode.UNAVAILABLE_DEPENDENCY,
            status_code=503,
        )
    user = User(
        display_name=payload.display_name.strip(),
        email_normalized=clean_email,
        password_hash=hash_password(payload.password),
        account_status=AccountStatus.ACTIVE,
        preferred_language="en",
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
            role_id=role.id,
            assigned_by=ctx.user.id,
            status="ACTIVE",
        )
    )
    if payload.is_lead:
        for perm_code in _LEAD_OVERRIDE_PERMS:
            perm = db.scalar(select(Permission).where(Permission.code == perm_code))
            if perm:
                db.add(
                    UserPermissionOverride(
                        user_id=user.id,
                        permission_id=perm.id,
                        granted=True,
                        granted_by=ctx.user.id,
                        reason="Granted lead admin preset by State Admin.",
                    )
                )
    mobile_e164: str | None = None
    if payload.mobile_number:
        mobile_e164 = apply_staff_mobile(db, user=user, raw_mobile=payload.mobile_number)
    assignment_data: dict[str, Any] = {}
    if any(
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
            role_enum=RoleCode.DISTRICT_MUNICIPAL_ADMIN,
            state_name=payload.state_name,
            jurisdiction_code=payload.jurisdiction_code,
            area_label=payload.area_label,
            department_id=payload.department_id,
            work_description=payload.work_description,
        )
    db.add(
        AuditEvent(
            actor_type=_actor_for(ctx.role),
            actor_id=ctx.user.id,
            action="LOCAL_ADMIN_CREATED",
            entity_type="user",
            entity_id=str(user.id),
            after_json={
                "role": RoleCode.DISTRICT_MUNICIPAL_ADMIN.value,
                "is_lead": payload.is_lead,
                **{k: v for k, v in assignment_data.items() if v is not None},
            },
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
            "account_status": user.account_status.value,
            "is_lead": payload.is_lead,
            **assignment_data,
        },
        message="District / Municipal Admin account created.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.patch("/admin/state/local-admins/{user_id}/assignment")
def update_local_admin_assignment(
    user_id: str,
    payload: UpdateLocalAdminAssignmentRequest,
    request: Request,
    db: DbDep,
    ctx: LocalManageDep,
) -> dict[str, Any]:
    uid = _parse_uuid(user_id, "user ID")
    target = db.get(User, uid)
    if target is None:
        raise AppError(message="Local admin not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    role_enum = resolve_primary_role(db, target.id)
    if role_enum != RoleCode.DISTRICT_MUNICIPAL_ADMIN:
        raise AppError(
            message="State Admin can edit assignments only for District Municipal Admin accounts.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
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
            actor_type=_actor_for(ctx.role),
            actor_id=ctx.user.id,
            action="LOCAL_ADMIN_ASSIGNMENT_UPDATED",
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
        message="Local officer location and work assignment updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.patch("/admin/state/local-admins/{user_id}/status")
def update_local_admin_status(
    user_id: str,
    payload: UpdateLocalAdminStatusRequest,
    request: Request,
    db: DbDep,
    ctx: LocalManageDep,
) -> dict[str, Any]:
    try:
        uid = uuid.UUID(user_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid user ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    target = db.get(User, uid)
    if target is None:
        raise AppError(message="User not found.", error_code=ErrorCode.NOT_FOUND, status_code=404)
    # Hard boundary: State Admin CANNOT touch state_admin or developer_main_admin accounts!
    if resolve_primary_role(db, target.id) != RoleCode.DISTRICT_MUNICIPAL_ADMIN:
        raise AppError(
            message="State Admin can manage District / Municipal Admin accounts only.",
            error_code=ErrorCode.FORBIDDEN,
            status_code=403,
        )
    prev = target.account_status.value
    next_status = AccountStatus(payload.account_status)
    target.account_status = next_status
    revoked_sessions = 0
    if next_status in {AccountStatus.BLOCKED, AccountStatus.DEACTIVATED}:
        now = datetime.now(UTC)
        active_sessions = db.scalars(
            select(DbSession).where(
                DbSession.user_id == target.id,
                DbSession.revoked_at.is_(None),
            )
        ).all()
        for sess in active_sessions:
            sess.revoked_at = now
            revoked_sessions += 1
    db.add(
        AuditEvent(
            actor_type=_actor_for(ctx.role),
            actor_id=ctx.user.id,
            action="LOCAL_ADMIN_STATUS_UPDATED",
            entity_type="user",
            entity_id=str(target.id),
            before_json={"account_status": prev},
            after_json={
                "account_status": target.account_status.value,
                "revoked_sessions": revoked_sessions,
            },
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    return make_success_response(
        data={"id": str(target.id), "account_status": target.account_status.value},
        message="Account status updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


# --- Self-Service Updates Ticker CRUD (APR-050: ONLY state_admin & developer_main_admin!) ---


@state_admin_router.get("/admin/announcements")
def list_admin_announcements(request: Request, db: DbDep, _ctx: TickerDep) -> dict[str, Any]:
    rows = db.scalars(
        select(PortalAnnouncement).order_by(
            PortalAnnouncement.is_pinned.desc(),
            PortalAnnouncement.display_order.asc(),
        )
    ).all()
    items = [
        {
            "id": str(r.id),
            "message_en": r.message_en,
            "message_hi": r.message_hi,
            "message_mr": r.message_mr,
            "link_url": r.link_url,
            "is_pinned": r.is_pinned,
            "is_active": r.is_active,
            "display_order": r.display_order,
            "version": r.version,
        }
        for r in rows
    ]
    return make_success_response(
        data={"items": items, "total": len(items)},
        message="Announcements loaded.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.post("/admin/announcements", status_code=201)
def create_announcement(
    payload: CreateAnnouncementRequest,
    request: Request,
    db: DbDep,
    ctx: TickerDep,
) -> dict[str, Any]:
    safe_url = _sanitize_ticker_url(payload.link_url)
    ann = PortalAnnouncement(
        message_en=payload.message_en.strip(),
        message_hi=payload.message_hi.strip() if payload.message_hi else None,
        message_mr=payload.message_mr.strip() if payload.message_mr else None,
        link_url=safe_url,
        scope=AnnouncementScope.PORTAL_WIDE,
        is_pinned=payload.is_pinned,
        is_active=payload.is_active,
        display_order=payload.display_order,
        created_by=ctx.user.id,
        updated_by=ctx.user.id,
    )
    db.add(ann)
    db.flush()
    db.add(
        AuditEvent(
            actor_type=_actor_for(ctx.role),
            actor_id=ctx.user.id,
            action="TICKER_ANNOUNCEMENT_CREATED",
            entity_type="portal_announcement",
            entity_id=str(ann.id),
            after_json={
                "message_en": ann.message_en,
                "is_pinned": ann.is_pinned,
                "is_active": ann.is_active,
                "link_url": ann.link_url,
            },
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    invalidate_public_ref_cache("announcements")
    return make_success_response(
        data={"id": str(ann.id), "message_en": ann.message_en, "version": ann.version},
        message="Ticker announcement published.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.patch("/admin/announcements/{announcement_id}")
def update_announcement(
    announcement_id: str,
    payload: UpdateAnnouncementRequest,
    request: Request,
    db: DbDep,
    ctx: TickerDep,
) -> dict[str, Any]:
    try:
        aid = uuid.UUID(announcement_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid announcement ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    ann = db.get(PortalAnnouncement, aid)
    if ann is None:
        raise AppError(
            message="Announcement not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    if ann.version != payload.expected_version:
        raise AppError(
            message="Announcement updated elsewhere. Reload the latest version.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )
    before_snapshot = {
        "message_en": ann.message_en,
        "is_pinned": ann.is_pinned,
        "is_active": ann.is_active,
        "link_url": ann.link_url,
        "version": ann.version,
    }
    if payload.message_en is not None:
        ann.message_en = payload.message_en.strip()
    if payload.message_hi is not None:
        ann.message_hi = payload.message_hi.strip() or None
    if payload.message_mr is not None:
        ann.message_mr = payload.message_mr.strip() or None
    if payload.link_url is not None:
        ann.link_url = _sanitize_ticker_url(payload.link_url)
    if payload.is_pinned is not None:
        ann.is_pinned = payload.is_pinned
    if payload.is_active is not None:
        ann.is_active = payload.is_active
    if payload.display_order is not None:
        ann.display_order = payload.display_order
    ann.updated_by = ctx.user.id
    ann.version += 1
    db.add(
        AuditEvent(
            actor_type=_actor_for(ctx.role),
            actor_id=ctx.user.id,
            action="TICKER_ANNOUNCEMENT_UPDATED",
            entity_type="portal_announcement",
            entity_id=str(ann.id),
            before_json=before_snapshot,
            after_json={
                "message_en": ann.message_en,
                "is_pinned": ann.is_pinned,
                "is_active": ann.is_active,
                "link_url": ann.link_url,
                "version": ann.version,
            },
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    invalidate_public_ref_cache("announcements")
    return make_success_response(
        data={"id": str(ann.id), "is_active": ann.is_active, "version": ann.version},
        message="Ticker announcement updated.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )


@state_admin_router.delete("/admin/announcements/{announcement_id}")
def delete_announcement(
    announcement_id: str,
    request: Request,
    db: DbDep,
    ctx: TickerDep,
) -> dict[str, Any]:
    try:
        aid = uuid.UUID(announcement_id)
    except ValueError as exc:
        raise AppError(
            message="Invalid announcement ID.",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        ) from exc
    ann = db.get(PortalAnnouncement, aid)
    if ann is None:
        raise AppError(
            message="Announcement not found.",
            error_code=ErrorCode.NOT_FOUND,
            status_code=404,
        )
    deleted_snapshot = {
        "message_en": ann.message_en,
        "is_pinned": ann.is_pinned,
        "is_active": ann.is_active,
        "version": ann.version,
    }
    db.delete(ann)
    db.add(
        AuditEvent(
            actor_type=_actor_for(ctx.role),
            actor_id=ctx.user.id,
            action="TICKER_ANNOUNCEMENT_DELETED",
            entity_type="portal_announcement",
            entity_id=str(aid),
            before_json=deleted_snapshot,
            correlation_id=_cid(request),
            outcome="SUCCESS",
        )
    )
    db.commit()
    invalidate_public_ref_cache("announcements")
    return make_success_response(
        data={"deleted": True, "id": str(aid)},
        message="Ticker announcement deleted.",
        correlation_id=_cid(request),
        schema_version=get_settings().schema_version,
    )
