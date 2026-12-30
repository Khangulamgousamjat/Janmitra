from pathlib import Path

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import CreateTable

import app.models  # noqa: F401
from app.db.base import Base
from app.db.enums import (
    AssignmentType,
    PriorityLevel,
    RoleCode,
    SubmissionMode,
)
from app.db.seed.csv_loader import load_categories_csv, load_departments_csv
from app.db.seed.seed_runner import run_seed
from app.models.governance import PortalAnnouncement, PortalAsset, PortalLeadership
from app.models.grievance import Assignment, Grievance
from app.models.identity import Department, DepartmentChannel, Jurisdiction, Permission, Role, User
from app.models.reference import Category, CategoryPolicyVersion, DemoHistoricalGrievance

MOCK_DATA_DIR = Path(__file__).resolve().parents[2] / "Test Cases" / "Sample_Test_Data"


def _make_memory_session():
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def test_schema_compiles_for_postgresql_dialect_and_has_optimistic_lock_versions() -> None:
    pg_dialect = postgresql.dialect()
    table_names = set(Base.metadata.tables.keys())
    assert len(table_names) >= 45

    for table in Base.metadata.tables.values():
        ddl = str(CreateTable(table).compile(dialect=pg_dialect))
        assert "CREATE TABLE" in ddl

    for versioned_table in (
        "grievances",
        "assignments",
        "clarification_requests",
        "category_policy_versions",
        "portal_announcements",
    ):
        assert "version" in Base.metadata.tables[versioned_table].c


def test_seed_loads_exact_official_csv_counts_and_is_idempotent() -> None:
    factory = _make_memory_session()
    with factory() as db:
        first = run_seed(db, MOCK_DATA_DIR)
        assert first.roles_count == 4
        assert first.departments_loaded == 20
        assert first.categories_loaded == 30
        assert first.history_loaded == 800
        assert first.quarantined_total == 0

        # Run a second time — must be strictly idempotent!
        second = run_seed(db, MOCK_DATA_DIR)
        assert second.roles_count == 4

        assert db.scalar(select(func.count(Role.id))) == 4
        assert db.scalar(select(func.count(Permission.id))) == 21
        assert db.scalar(select(func.count(Jurisdiction.id))) == 18  # state + district + 16 talukas
        assert db.scalar(select(func.count(Department.id))) == 20
        assert db.scalar(select(func.count(Category.id))) == 30
        assert db.scalar(select(func.count(DemoHistoricalGrievance.id))) == 800
        assert db.scalar(select(func.count(PortalAsset.id))) == 3
        assert db.scalar(select(func.count(PortalLeadership.id))) == 2
        assert db.scalar(select(func.count(PortalAnnouncement.id))) == 1

        role_codes = set(db.scalars(select(Role.code)))
        assert role_codes == {
            RoleCode.CITIZEN,
            RoleCode.DISTRICT_MUNICIPAL_ADMIN,
            RoleCode.STATE_ADMIN,
            RoleCode.DEVELOPER_MAIN_ADMIN,
        }


def test_seed_enforces_sensitive_policy_and_mock_contact_safety_invariants() -> None:
    factory = _make_memory_session()
    with factory() as db:
        run_seed(db, MOCK_DATA_DIR)

        # Sensitive categories MUST NEVER allow auto_resolution_allowed
        bad_policies = db.scalars(
            select(CategoryPolicyVersion).where(
                CategoryPolicyVersion.sensitive.is_(True),
                CategoryPolicyVersion.auto_resolution_allowed.is_(True),
            )
        ).all()
        assert bad_policies == []

        sensitive_codes = set(
            db.scalars(
                select(Category.source_category_id)
                .join(CategoryPolicyVersion, CategoryPolicyVersion.category_id == Category.id)
                .where(CategoryPolicyVersion.sensitive.is_(True))
            )
        )
        assert {"C010", "C017", "C018", "C026", "C030"}.issubset(sensitive_codes)

        # Historical sensitive cases MUST NEVER be ai_auto_closed
        bad_history = db.scalars(
            select(DemoHistoricalGrievance).where(
                DemoHistoricalGrievance.sensitive.is_(True),
                DemoHistoricalGrievance.ai_auto_closed.is_(True),
            )
        ).all()
        assert bad_history == []

        # Every synthetic department channel MUST be marked is_mock=True, is_real_contact=False
        channels = db.scalars(select(DepartmentChannel)).all()
        assert len(channels) == 40  # 20 email + 20 mock webhook
        assert all(c.is_mock is True and c.is_real_contact is False for c in channels)

        # Unauthorised emblems/portraits must default to authorised_for_prod=False
        assert all(a.authorised_for_prod is False for a in db.scalars(select(PortalAsset)).all())
        assert all(
            leader.authorised_for_prod is False
            for leader in db.scalars(select(PortalLeadership)).all()
        )


def test_partial_unique_index_blocks_two_active_primary_assignments() -> None:
    factory = _make_memory_session()
    with factory() as db:
        run_seed(db, MOCK_DATA_DIR)
        dept = db.scalar(select(Department).where(Department.source_department_id == "D001"))
        cat = db.scalar(select(Category).where(Category.source_category_id == "C001"))
        policy = db.scalar(
            select(CategoryPolicyVersion).where(CategoryPolicyVersion.category_id == cat.id)
        )
        w1 = User(display_name="Worker One", email_normalized="w1@example.invalid")
        w2 = User(display_name="Worker Two", email_normalized="w2@example.invalid")
        db.add_all([w1, w2])
        db.flush()

        g = Grievance(
            public_reference="GRV-TEST-0001",
            submission_mode=SubmissionMode.GUEST,
            title="Pothole on main road",
            description_original="Large pothole causing delays.",
            category_id=cat.id,
            department_id=dept.id,
            policy_version_id=policy.id,
            priority=PriorityLevel.HIGH,
        )
        db.add(g)
        db.flush()

        # 1 PRIMARY + 1 ASSISTING allowed
        db.add(
            Assignment(
                grievance_id=g.id,
                department_id=dept.id,
                assignee_user_id=w1.id,
                assignment_type=AssignmentType.PRIMARY,
                active=True,
            )
        )
        db.add(
            Assignment(
                grievance_id=g.id,
                department_id=dept.id,
                assignee_user_id=w2.id,
                assignment_type=AssignmentType.ASSISTING,
                active=True,
            )
        )
        db.commit()

        # 2nd active PRIMARY on the same grievance MUST fail with IntegrityError
        db.add(
            Assignment(
                grievance_id=g.id,
                department_id=dept.id,
                assignee_user_id=w2.id,
                assignment_type=AssignmentType.PRIMARY,
                active=True,
            )
        )
        with pytest.raises(IntegrityError):
            db.commit()


def test_csv_loader_quarantines_invalid_policy_and_real_contact_rows(tmp_path: Path) -> None:
    bad_dept = tmp_path / "depts.csv"
    bad_dept.write_text(
        "department_id,department_name,service_scope,jurisdiction_type,jurisdiction_mapping,"
        "contact_email_demo,contact_channel,mock_webhook_id,is_real_contact,notes\n"
        "D999,Bad Dept,Test,District,All,bad@example.invalid,Email,MOCK-1,True,Oops\n",
        encoding="utf-8",
    )
    res_dept = load_departments_csv(bad_dept)
    assert len(res_dept.valid_rows) == 0
    assert len(res_dept.quarantined_rows) == 1

    bad_cat = tmp_path / "cats.csv"
    bad_cat.write_text(
        "category_id,category,subcategory,responsible_department_id,default_assignee,"
        "sla_days,sensitive,identity_hiding,default_priority,auto_resolution_allowed,policy_note\n"
        "C999,Safety,Bad,D001,Officer,1,True,True,CRITICAL,True,Invalid!\n",
        encoding="utf-8",
    )
    res_cat = load_categories_csv(bad_cat, {"D001"})
    assert len(res_cat.valid_rows) == 0
    assert len(res_cat.quarantined_rows) == 1
