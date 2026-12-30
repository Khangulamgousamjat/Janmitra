from dataclasses import dataclass
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.enums import (
    AnnouncementScope,
    JurisdictionType,
    NotificationChannel,
    RoleCode,
)
from app.db.seed.csv_loader import (
    NANDED_TALUKAS,
    load_categories_csv,
    load_departments_csv,
    load_history_csv,
)
from app.models.governance import PortalAnnouncement, PortalAsset, PortalLeadership
from app.models.identity import (
    Department,
    DepartmentChannel,
    DepartmentJurisdiction,
    Jurisdiction,
    Permission,
    Role,
    RolePermission,
)
from app.models.reference import (
    Category,
    CategoryPolicyVersion,
    DatasetImportBatch,
    DemoHistoricalGrievance,
    SlaPolicy,
)

ROLE_DEFINITIONS: tuple[tuple[RoleCode, str, str], ...] = (
    (
        RoleCode.CITIZEN,
        "Citizen",
        "Public self-registered citizen managing own profile, drafts, and linked grievances.",
    ),
    (
        RoleCode.DISTRICT_MUNICIPAL_ADMIN,
        "District / Municipal Admin",
        (
            "Merged local operational login (Officer + Dept Head + City/Taluka + District) "
            "governed by granular permission flags."
        ),
    ),
    (
        RoleCode.STATE_ADMIN,
        "State Admin",
        (
            "Statewide oversight, escalations, District/Municipal account management, "
            "and self-service announcements."
        ),
    ),
    (
        RoleCode.DEVELOPER_MAIN_ADMIN,
        "Developer Main Admin",
        (
            "Merged platform governance + technical/AI ops login (Super Admin + Developer Admin). "
            "Cannot erase audit history."
        ),
    ),
)

PERMISSION_DEFINITIONS: tuple[tuple[str, str, str, str], ...] = (
    ("grievance.read.own", "grievance", "read", "Read own citizen grievances."),
    ("grievance.create", "grievance", "create", "Submit a grievance."),
    (
        "grievance.edit.window",
        "grievance",
        "edit",
        "Edit/withdraw own grievance within 30-minute window.",
    ),
    (
        "grievance.work.assigned",
        "grievance",
        "work",
        "Work assigned/shared cases, clarify, notes, upload proof.",
    ),
    (
        "grievance.reject.recommend",
        "grievance",
        "recommend_reject",
        "Submit rejection recommendation only (v8.3).",
    ),
    (
        "grievance.reject.approve",
        "grievance",
        "approve_reject",
        "Approve or return rejection recommendations.",
    ),
    ("grievance.assign", "grievance", "assign", "Assign/reassign grievances within scope."),
    (
        "grievance.verify.completion",
        "grievance",
        "verify",
        "Verify completion evidence where configured (v7.6).",
    ),
    ("grievance.incident.manage", "incident", "manage", "Link/unlink duplicate incident clusters."),
    (
        "stats.personal.only",
        "analytics",
        "read_personal",
        "Restricted to personal-only KPI metrics (v8.3).",
    ),
    (
        "stats.scope.read",
        "analytics",
        "read_scope",
        "Read department/local/state aggregate analytics.",
    ),
    (
        "citizen.pii.audit_read",
        "citizen",
        "read_pii",
        "Audited cross-scope citizen-detail visibility (v8.8 §30.4 gate).",
    ),
    (
        "account.local.manage",
        "account",
        "manage_local",
        "Manage local worker & citizen accounts in scope.",
    ),
    (
        "account.district.manage",
        "account",
        "manage_district",
        "Manage District/Municipal Admin accounts in state scope.",
    ),
    (
        "account.global.manage",
        "account",
        "manage_global",
        "Manage State/District/Citizen accounts system-wide.",
    ),
    (
        "announcements.manage",
        "portal",
        "manage_announcements",
        "Create/edit/schedule/delete ticker updates (APR-050).",
    ),
    (
        "portal.assets.manage",
        "portal",
        "manage_assets",
        "Manage emblems, banner, and PM/CM leadership registry (APR-048).",
    ),
    (
        "policy.config.manage",
        "policy",
        "manage",
        "Manage categories, SLAs, RBAC flags, and security settings.",
    ),
    ("audit.read", "audit", "read", "Read scoped immutable audit & security logs."),
    (
        "agent.traces.read",
        "ai",
        "read_traces",
        "Inspect 8-node LangGraph run metadata (no hidden CoT).",
    ),
    (
        "platform.ops.manage",
        "platform",
        "manage",
        "Technical health, migrations, vector index, backups & incidents.",
    ),
)

ROLE_PERMISSION_MAP: dict[RoleCode, tuple[str, ...]] = {
    RoleCode.CITIZEN: (
        "grievance.read.own",
        "grievance.create",
        "grievance.edit.window",
    ),
    # Default safe worker flags; lead/admin flags granted via user_permission_overrides!
    RoleCode.DISTRICT_MUNICIPAL_ADMIN: (
        "grievance.work.assigned",
        "grievance.reject.recommend",
        "stats.personal.only",
    ),
    RoleCode.STATE_ADMIN: (
        "grievance.reject.approve",
        "grievance.assign",
        "grievance.verify.completion",
        "grievance.incident.manage",
        "stats.scope.read",
        "account.district.manage",
        "announcements.manage",
        "audit.read",
        "agent.traces.read",
    ),
    RoleCode.DEVELOPER_MAIN_ADMIN: tuple(
        p[0] for p in PERMISSION_DEFINITIONS if p[0] != "stats.personal.only"
    ),
}


@dataclass
class SeedSummary:
    roles_count: int
    permissions_count: int
    jurisdictions_count: int
    departments_loaded: int
    categories_loaded: int
    history_loaded: int
    quarantined_total: int


def _seed_roles_and_permissions(db: Session) -> tuple[int, int]:
    roles_by_code: dict[RoleCode, Role] = {}
    for code, name, desc in ROLE_DEFINITIONS:
        role = db.scalar(select(Role).where(Role.code == code))
        if not role:
            role = Role(code=code, name=name, description=desc, is_system_role=True)
            db.add(role)
            db.flush()
        roles_by_code[code] = role

    perms_by_code: dict[str, Permission] = {}
    for code, resource, action, desc in PERMISSION_DEFINITIONS:
        perm = db.scalar(select(Permission).where(Permission.code == code))
        if not perm:
            perm = Permission(code=code, resource=resource, action=action, description=desc)
            db.add(perm)
            db.flush()
        perms_by_code[code] = perm

    for role_code, perm_codes in ROLE_PERMISSION_MAP.items():
        role = roles_by_code[role_code]
        for perm_code in perm_codes:
            perm = perms_by_code[perm_code]
            existing = db.scalar(
                select(RolePermission).where(
                    RolePermission.role_id == role.id,
                    RolePermission.permission_id == perm.id,
                )
            )
            if not existing:
                db.add(RolePermission(role_id=role.id, permission_id=perm.id))

    db.flush()
    return len(roles_by_code), len(perms_by_code)


def _seed_jurisdictions(db: Session) -> dict[str, Jurisdiction]:
    state = db.scalar(select(Jurisdiction).where(Jurisdiction.source_code == "IN-MH"))
    if not state:
        state = Jurisdiction(source_code="IN-MH", name="Maharashtra", type=JurisdictionType.STATE)
        db.add(state)
        db.flush()

    district = db.scalar(select(Jurisdiction).where(Jurisdiction.source_code == "IN-MH-NANDED"))
    if not district:
        district = Jurisdiction(
            source_code="IN-MH-NANDED",
            name="Nanded",
            type=JurisdictionType.DISTRICT,
            parent_id=state.id,
        )
        db.add(district)
        db.flush()

    by_name: dict[str, Jurisdiction] = {"Maharashtra": state, "Nanded_District": district}
    for taluka_name in NANDED_TALUKAS:
        code = f"IN-MH-NANDED-{taluka_name.upper()}"
        taluka = db.scalar(select(Jurisdiction).where(Jurisdiction.source_code == code))
        if not taluka:
            taluka = Jurisdiction(
                source_code=code,
                name=taluka_name,
                type=JurisdictionType.TALUKA,
                parent_id=district.id,
            )
            db.add(taluka)
            db.flush()
        by_name[taluka_name] = taluka
    return by_name


def _seed_portal_defaults(db: Session, state_id) -> None:
    default_assets = (
        ("india_emblem", "/assets/brand/india-emblem.png", "Government of India Emblem"),
        (
            "maharashtra_seal",
            "/assets/brand/maharashtra-seal.png",
            "Government of Maharashtra Seal",
        ),
        ("red_fort_banner", "/assets/brand/red-fort-banner.jpg", "Red Fort (Lal Qila) hero banner"),
    )
    for key, path, alt in default_assets:
        if not db.scalar(select(PortalAsset).where(PortalAsset.asset_key == key)):
            db.add(
                PortalAsset(
                    asset_key=key,
                    asset_path=path,
                    alt_text_en=alt,
                    authorised_for_prod=False,
                    is_active=True,
                )
            )

    default_leaders = (
        (
            "pm_india",
            "Hon'ble Prime Minister of India",
            "Shri Narendra Modi",
            "Government of India",
            "/assets/brand/leader-pm-india.jpg",
            1,
        ),
        (
            "cm_maharashtra",
            "Hon'ble Chief Minister of Maharashtra",
            "Shri Devendra Fadnavis",
            "Government of Maharashtra",
            "/assets/brand/leader-cm-maharashtra.jpg",
            2,
        ),
    )
    for slot_key, office, name, org, portrait, order in default_leaders:
        if not db.scalar(select(PortalLeadership).where(PortalLeadership.slot_key == slot_key)):
            db.add(
                PortalLeadership(
                    slot_key=slot_key,
                    office_en=office,
                    leader_name=name,
                    organization_en=org,
                    portrait_asset_path=portrait,
                    display_order=order,
                    authorised_for_prod=False,
                    is_active=True,
                )
            )

    if not db.scalar(select(PortalAnnouncement).limit(1)):
        db.add(
            PortalAnnouncement(
                message_en=(
                    "Welcome to JanMitra AI (Demo Prototype): Submit grievances in English, Hindi, "
                    "or Marathi — Guests can upload photos, videos, and PDFs without logging in."
                ),
                message_hi=(
                    "जनमित्र एआई (डेमो प्रोटोटाइप) में आपका स्वागत है: बिना लॉगिन के भी फोटो, "
                    "वीडियो और PDF साक्ष्य के साथ शिकायत दर्ज करें।"
                ),
                message_mr=(
                    "जनमित्र एआय (डेमो प्रोटोटाइप) मध्ये आपले स्वागत आहे: लॉगिन न करताही फोटो, "
                    "व्हिडिओ आणि PDF पुराव्यांसह तक्रार नोंदवा."
                ),
                scope=AnnouncementScope.PORTAL_WIDE,
                state_id=state_id,
                display_order=1,
                is_pinned=True,
                is_active=True,
            )
        )


def run_seed(db: Session, mock_data_dir: Path) -> SeedSummary:
    """Idempotent seed for roles, permissions, jurisdictions, CSV pack & portal defaults."""
    roles_count, perms_count = _seed_roles_and_permissions(db)
    jurisdictions = _seed_jurisdictions(db)
    district = jurisdictions["Nanded_District"]

    dept_res = load_departments_csv(mock_data_dir / "department_directory.csv")
    dept_map: dict[str, Department] = {}
    for row in dept_res.valid_rows:
        dept = db.scalar(
            select(Department).where(Department.source_department_id == row["source_department_id"])
        )
        if not dept:
            dept = Department(
                source_department_id=row["source_department_id"],
                name=row["name"],
                service_scope=row["service_scope"],
                jurisdiction_type=row["jurisdiction_type"],
                jurisdiction_mapping=row["jurisdiction_mapping"],
                is_mock_data=True,
                active=True,
                notes=row["notes"],
            )
            db.add(dept)
            db.flush()
        dept_map[row["source_department_id"]] = dept

        # Map district coverage idempotently
        if not db.scalar(
            select(DepartmentJurisdiction).where(
                DepartmentJurisdiction.department_id == dept.id,
                DepartmentJurisdiction.jurisdiction_id == district.id,
            )
        ):
            db.add(
                DepartmentJurisdiction(
                    department_id=dept.id,
                    jurisdiction_id=district.id,
                    coverage_type="DISTRICT_WIDE",
                )
            )

        # Register mock contact channels strictly marked is_mock=True, is_real_contact=False
        for ch_type, endpoint in (
            (NotificationChannel.EMAIL, row["contact_email_demo"]),
            (NotificationChannel.IN_APP, row["mock_webhook_id"]),
        ):
            if endpoint and not db.scalar(
                select(DepartmentChannel).where(
                    DepartmentChannel.department_id == dept.id,
                    DepartmentChannel.channel_type == ch_type,
                    DepartmentChannel.endpoint_ref == endpoint,
                )
            ):
                db.add(
                    DepartmentChannel(
                        department_id=dept.id,
                        channel_type=ch_type,
                        endpoint_ref=endpoint,
                        is_mock=True,
                        is_real_contact=row["is_real_contact"],
                        active=True,
                    )
                )

    db.add(
        DatasetImportBatch(
            source_filename=dept_res.source_filename,
            dataset_kind="departments",
            sha256_checksum=dept_res.sha256_checksum,
            rows_total=dept_res.rows_total,
            rows_loaded=len(dept_res.valid_rows),
            rows_quarantined=len(dept_res.quarantined_rows),
            quarantine_details=dept_res.quarantined_rows,
        )
    )

    cat_res = load_categories_csv(mock_data_dir / "grievance_category_master.csv", set(dept_map))
    cat_map: dict[str, Category] = {}
    for row in cat_res.valid_rows:
        cat = db.scalar(
            select(Category).where(Category.source_category_id == row["source_category_id"])
        )
        if not cat:
            cat = Category(
                source_category_id=row["source_category_id"],
                category_name=row["category_name"],
                subcategory_name=row["subcategory_name"],
                responsible_department_id=dept_map[row["responsible_source_department_id"]].id,
                default_assignee_source=row["default_assignee_source"],
                active=True,
                source_dataset_version=cat_res.sha256_checksum[:12],
            )
            db.add(cat)
            db.flush()
        cat_map[row["source_category_id"]] = cat

        policy = db.scalar(
            select(CategoryPolicyVersion).where(
                CategoryPolicyVersion.category_id == cat.id,
                CategoryPolicyVersion.policy_version == 1,
            )
        )
        if not policy:
            policy = CategoryPolicyVersion(
                category_id=cat.id,
                policy_version=1,
                sla_days=row["sla_days"],
                sensitive=row["sensitive"],
                identity_hiding=row["identity_hiding"],
                default_priority=row["default_priority"],
                auto_resolution_allowed=row["auto_resolution_allowed"],
                policy_note=row["policy_note"],
            )
            db.add(policy)
            db.flush()
            db.add(
                SlaPolicy(
                    category_policy_version_id=policy.id,
                    priority=row["default_priority"],
                    response_days=min(1, row["sla_days"]),
                    resolution_days=row["sla_days"],
                    calendar_type="DEMO_CALENDAR",
                )
            )

    db.add(
        DatasetImportBatch(
            source_filename=cat_res.source_filename,
            dataset_kind="categories",
            sha256_checksum=cat_res.sha256_checksum,
            rows_total=cat_res.rows_total,
            rows_loaded=len(cat_res.valid_rows),
            rows_quarantined=len(cat_res.quarantined_rows),
            quarantine_details=cat_res.quarantined_rows,
        )
    )

    hist_res = load_history_csv(
        mock_data_dir / "mock_grievance_history.csv",
        set(cat_map),
        set(dept_map),
    )
    for row in hist_res.valid_rows:
        if not db.scalar(
            select(DemoHistoricalGrievance).where(
                DemoHistoricalGrievance.source_grievance_id == row["source_grievance_id"]
            )
        ):
            db.add(
                DemoHistoricalGrievance(
                    source_grievance_id=row["source_grievance_id"],
                    complaint_text=row["complaint_text"],
                    category_id=cat_map[row["source_category_id"]].id,
                    department_id=dept_map[row["source_department_id"]].id,
                    broad_location_taluka=row["broad_location_taluka"],
                    broad_location_locality=row["broad_location_locality"],
                    submission_date=row["submission_date"],
                    resolution_date=row["resolution_date"],
                    status=row["status"],
                    resolution_text=row["resolution_text"],
                    citizen_feedback=row["citizen_feedback"],
                    priority=row["priority"],
                    sla_days=row["sla_days"],
                    sensitive=row["sensitive"],
                    identity_hiding=row["identity_hiding"],
                    resolution_actor=row["resolution_actor"],
                    ai_auto_closed=row["ai_auto_closed"],
                    data_origin=row["data_origin"],
                )
            )

    db.add(
        DatasetImportBatch(
            source_filename=hist_res.source_filename,
            dataset_kind="historical_grievances",
            sha256_checksum=hist_res.sha256_checksum,
            rows_total=hist_res.rows_total,
            rows_loaded=len(hist_res.valid_rows),
            rows_quarantined=len(hist_res.quarantined_rows),
            quarantine_details=hist_res.quarantined_rows,
        )
    )

    _seed_portal_defaults(db, jurisdictions["Maharashtra"].id)
    db.commit()

    return SeedSummary(
        roles_count=roles_count,
        permissions_count=perms_count,
        jurisdictions_count=len(jurisdictions),
        departments_loaded=len(dept_res.valid_rows),
        categories_loaded=len(cat_res.valid_rows),
        history_loaded=len(hist_res.valid_rows),
        quarantined_total=(
            len(dept_res.quarantined_rows)
            + len(cat_res.quarantined_rows)
            + len(hist_res.quarantined_rows)
        ),
    )


if __name__ == "__main__":
    from app.db.session import get_session_factory

    default_mock_dir = Path(__file__).resolve().parents[4] / "Test Cases" / "Sample_Test_Data"
    session_factory = get_session_factory()
    with session_factory() as session:
        summary = run_seed(session, default_mock_dir)
    print(f"Seed complete: {summary}")
