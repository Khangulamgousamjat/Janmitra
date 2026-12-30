"""Shared helper for officer location, jurisdiction, department & work description.

Zero database migrations required: cleanly reuses existing `StaffProfile`,
`JurisdictionScope`, `DepartmentMembership`, `Jurisdiction`, and `Department` tables.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError, ErrorCode
from app.core.security import normalize_indian_mobile
from app.db.enums import JurisdictionType, RoleCode
from app.models.identity import (
    Department,
    DepartmentMembership,
    Jurisdiction,
    JurisdictionScope,
    StaffProfile,
    User,
    UserRoleAssignment,
)

_MAX_DESIGNATION_LEN = 160


def apply_staff_mobile(
    db: Session,
    *,
    user: User,
    raw_mobile: str | None,
) -> str | None:
    """Validate & save optional staff mobile number (contact / future SMS OTP only; NOT for login)."""
    cleaned = (raw_mobile or "").strip()
    if not cleaned:
        user.mobile_e164 = None
        user.mobile_verified_at = None
        return None
    normalized = normalize_indian_mobile(cleaned)
    if not normalized:
        raise AppError(
            message="Enter a valid 10-digit Indian mobile number (starting with 6–9).",
            error_code=ErrorCode.VALIDATION_ERROR,
            status_code=422,
        )
    conflict = db.scalar(
        select(User).where(User.mobile_e164 == normalized, User.id != user.id)
    )
    if conflict is not None:
        raise AppError(
            message="This mobile number is already linked to another account.",
            error_code=ErrorCode.CONFLICT,
            status_code=409,
        )
    if user.mobile_e164 != normalized:
        user.mobile_e164 = normalized
        user.mobile_verified_at = None  # Future SMS OTP will verify it
    return normalized


def format_mobile_local(mobile_e164: str | None) -> str | None:
    """Convert +919876543210 -> 9876543210 for crisp editable form inputs."""
    if not mobile_e164:
        return None
    return mobile_e164.removeprefix("+91")


def encode_staff_designation(
    *,
    state_name: str | None = None,
    area_label: str | None = None,
    work_description: str | None = None,
    role_enum: RoleCode = RoleCode.DISTRICT_MUNICIPAL_ADMIN,
) -> str:
    """Encode state, area/ward, and work notes cleanly within VARCHAR(160)."""
    parts: list[str] = []
    st = (state_name or "").replace("|", "/").strip()
    ar = (area_label or "").replace("|", "/").strip()
    wk = (work_description or "").replace("|", "/").strip()

    if st:
        parts.append(f"State: {st[:45]}")
    if ar:
        parts.append(f"Area: {ar[:45]}")
    if wk:
        parts.append(f"Work: {wk}")

    if not parts:
        return (
            "State Admin"
            if role_enum == RoleCode.STATE_ADMIN
            else "Developer Main Admin"
            if role_enum == RoleCode.DEVELOPER_MAIN_ADMIN
            else "District Municipal Admin"
        )
    return " | ".join(parts)[:_MAX_DESIGNATION_LEN]


def parse_staff_designation(raw: str | None) -> dict[str, str]:
    """Parse structured `State: ... | Area: ... | Work: ...` or legacy plain text."""
    text = (raw or "").strip()
    out = {"state_name": "", "area_label": "", "work_description": ""}
    if not text:
        return out
    if "|" not in text and not text.startswith(("State:", "Area:", "Work:")):
        out["work_description"] = text
        return out
    for segment in text.split("|"):
        seg = segment.strip()
        if seg.startswith("State:"):
            out["state_name"] = seg.removeprefix("State:").strip()
        elif seg.startswith("Area:"):
            out["area_label"] = seg.removeprefix("Area:").strip()
        elif seg.startswith("Work:"):
            out["work_description"] = seg.removeprefix("Work:").strip()
        elif seg and not out["work_description"]:
            out["work_description"] = seg
    return out


def _resolve_department(db: Session, raw_dept: str | None) -> Department | None:
    val = (raw_dept or "").strip()
    if not val:
        return None
    # Support both UUID and source_department_id (e.g. "D001")
    try:
        dept_uuid = uuid.UUID(val)
        found = db.get(Department, dept_uuid)
        if found:
            return found
    except ValueError:
        pass
    by_code = db.scalar(
        select(Department).where(func.upper(Department.source_department_id) == val.upper())
    )
    if by_code:
        return by_code
    return db.scalar(select(Department).where(func.lower(Department.name) == val.lower()))


def _resolve_jurisdiction(
    db: Session, jurisdiction_code: str | None, state_name: str | None
) -> Jurisdiction | None:
    code = (jurisdiction_code or "").strip()
    if code:
        found = db.scalar(select(Jurisdiction).where(Jurisdiction.source_code == code))
        if found:
            return found
    st = (state_name or "").strip()
    if st:
        return db.scalar(
            select(Jurisdiction).where(
                Jurisdiction.type == JurisdictionType.STATE,
                func.lower(Jurisdiction.name) == st.lower(),
            )
        )
    return None


def _generate_employee_code(db: Session, user_id: uuid.UUID, role_enum: RoleCode) -> str:
    prefix = (
        "JM-SA"
        if role_enum == RoleCode.STATE_ADMIN
        else "JM-DMA"
        if role_enum == RoleCode.DEVELOPER_MAIN_ADMIN
        else "JM-LOC"
    )
    short = user_id.hex[:6].upper()
    candidate = f"{prefix}-{short}"
    existing = db.scalar(select(StaffProfile).where(StaffProfile.employee_code == candidate))
    if existing and existing.user_id != user_id:
        candidate = f"{prefix}-{uuid.uuid4().hex[:6].upper()}"
    return candidate


def apply_staff_assignment(
    db: Session,
    *,
    user: User,
    role_enum: RoleCode,
    state_name: str | None = None,
    jurisdiction_code: str | None = None,
    area_label: str | None = None,
    department_id: str | None = None,
    work_description: str | None = None,
) -> dict[str, Any]:
    """Create/update StaffProfile, JurisdictionScope, and DepartmentMembership safely."""
    dept = _resolve_department(db, department_id)
    jur = _resolve_jurisdiction(db, jurisdiction_code, state_name)

    resolved_state = (state_name or "").strip()
    if not resolved_state and jur and jur.type == JurisdictionType.STATE:
        resolved_state = jur.name

    # If user picked a District/Taluka jurisdiction without typing state, try resolving state parent
    if not resolved_state and jur and jur.parent_id:
        parent = db.get(Jurisdiction, jur.parent_id)
        if parent and parent.type == JurisdictionType.STATE:
            resolved_state = parent.name
        elif parent and parent.parent_id:
            grand = db.get(Jurisdiction, parent.parent_id)
            if grand and grand.type == JurisdictionType.STATE:
                resolved_state = grand.name

    encoded = encode_staff_designation(
        state_name=resolved_state,
        area_label=area_label,
        work_description=work_description,
        role_enum=role_enum,
    )

    profile = db.get(StaffProfile, user.id)
    if profile is None:
        profile = StaffProfile(
            user_id=user.id,
            employee_code=_generate_employee_code(db, user.id, role_enum),
            department_id=dept.id if dept else None,
            designation=encoded,
            active_from=datetime.now(UTC),
        )
        db.add(profile)
    else:
        profile.department_id = dept.id if dept else None
        profile.designation = encoded

    # Sync JurisdictionScope on active role assignment
    active_assign = db.scalar(
        select(UserRoleAssignment).where(
            UserRoleAssignment.user_id == user.id,
            UserRoleAssignment.status == "ACTIVE",
        )
    )
    if active_assign is not None:
        old_scopes = db.scalars(
            select(JurisdictionScope).where(
                JurisdictionScope.role_assignment_id == active_assign.id
            )
        ).all()
        for sc in old_scopes:
            db.delete(sc)
        if jur is not None:
            db.add(
                JurisdictionScope(
                    role_assignment_id=active_assign.id,
                    jurisdiction_id=jur.id,
                    scope_type=jur.type.value,
                    include_descendants=True,
                )
            )

    # Sync DepartmentMembership cleanly
    existing_memberships = db.scalars(
        select(DepartmentMembership).where(
            DepartmentMembership.user_id == user.id,
            DepartmentMembership.valid_until.is_(None),
        )
    ).all()
    for mem in existing_memberships:
        if dept is None or mem.department_id != dept.id:
            mem.valid_until = datetime.now(UTC)
    if dept is not None and not any(m.department_id == dept.id for m in existing_memberships):
        db.add(
            DepartmentMembership(
                user_id=user.id,
                department_id=dept.id,
                membership_role="OFFICER",
                valid_from=datetime.now(UTC),
            )
        )

    db.flush()
    return {
        "employee_code": profile.employee_code,
        "state_name": resolved_state or None,
        "jurisdiction_code": jur.source_code if jur else None,
        "jurisdiction_name": jur.name if jur else None,
        "jurisdiction_type": jur.type.value if jur else None,
        "area_label": (area_label or "").strip() or None,
        "department_id": dept.source_department_id if dept else None,
        "department_name": dept.name if dept else None,
        "work_description": (work_description or "").strip() or None,
    }


def load_staff_assignments_map(
    db: Session, user_ids: list[uuid.UUID]
) -> dict[uuid.UUID, dict[str, Any]]:
    """Batch-load location, department, and work metadata for a list of user IDs (zero N+1)."""
    if not user_ids:
        return {}

    profiles = {
        p.user_id: p
        for p in db.scalars(select(StaffProfile).where(StaffProfile.user_id.in_(user_ids))).all()
    }
    dept_ids = {p.department_id for p in profiles.values() if p.department_id}
    depts = (
        {
            d.id: d
            for d in db.scalars(select(Department).where(Department.id.in_(dept_ids))).all()
        }
        if dept_ids
        else {}
    )

    # Load JurisdictionScope for each user's active role assignment
    scope_rows = db.execute(
        select(UserRoleAssignment.user_id, Jurisdiction)
        .join(JurisdictionScope, JurisdictionScope.role_assignment_id == UserRoleAssignment.id)
        .join(Jurisdiction, Jurisdiction.id == JurisdictionScope.jurisdiction_id)
        .where(
            UserRoleAssignment.user_id.in_(user_ids),
            UserRoleAssignment.status == "ACTIVE",
        )
    ).all()
    jur_by_user: dict[uuid.UUID, Jurisdiction] = {}
    for uid, jur in scope_rows:
        jur_by_user.setdefault(uid, jur)

    # Pre-fetch parent state names if needed
    parent_ids = {j.parent_id for j in jur_by_user.values() if j.parent_id}
    parents = (
        {
            p.id: p
            for p in db.scalars(select(Jurisdiction).where(Jurisdiction.id.in_(parent_ids))).all()
        }
        if parent_ids
        else {}
    )
    grand_ids = {p.parent_id for p in parents.values() if p.parent_id}
    grands = (
        {
            g.id: g
            for g in db.scalars(select(Jurisdiction).where(Jurisdiction.id.in_(grand_ids))).all()
        }
        if grand_ids
        else {}
    )

    result: dict[uuid.UUID, dict[str, Any]] = {}
    for uid in user_ids:
        prof = profiles.get(uid)
        jur = jur_by_user.get(uid)
        parsed = parse_staff_designation(prof.designation if prof else None)
        dept = depts.get(prof.department_id) if prof and prof.department_id else None

        state_name = parsed["state_name"]
        if not state_name and jur:
            if jur.type == JurisdictionType.STATE:
                state_name = jur.name
            elif jur.parent_id and jur.parent_id in parents:
                par = parents[jur.parent_id]
                if par.type == JurisdictionType.STATE:
                    state_name = par.name
                elif par.parent_id and par.parent_id in grands:
                    gr = grands[par.parent_id]
                    if gr.type == JurisdictionType.STATE:
                        state_name = gr.name

        result[uid] = {
            "employee_code": prof.employee_code if prof else None,
            "state_name": state_name or None,
            "jurisdiction_code": jur.source_code if jur else None,
            "jurisdiction_name": jur.name if jur else None,
            "jurisdiction_type": jur.type.value if jur else None,
            "area_label": parsed["area_label"] or None,
            "department_id": dept.source_department_id if dept else None,
            "department_name": dept.name if dept else None,
            "work_description": parsed["work_description"] or None,
        }
    return result
