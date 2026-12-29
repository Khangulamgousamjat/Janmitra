"""Extension 01 (HackFusion 4.0): Live Policy & Schema Versioning Models.

Purely additive tables — zero destructive changes to existing V1 schema.
Supports:
- Ordered live policy bundles (V1 -> V2 -> V3 -> V4) with SHA-256 checksums
- Dynamic form field schema definitions (text, integer range, boolean, enum)
- Extended category snapshots (required_fields, evidence_mode, escalation_hours)
- Taluka-level local_rules overrides (department_id, sla_days, require_review)
- Per-grievance dynamic answers & validation state
- Immutable per-case policy migration audit + UNIQUE idempotency lock for WorkOrders
- Rejected/invalid bundle audit log (e.g., duplicate_id, unknown_department, etc.)
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPrimaryKeyMixin, utcnow

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class PolicyBundle(Base, UUIDPrimaryKeyMixin):
    """Versioned live policy & schema release ledger (V1, V2, V3, V4...)."""

    __tablename__ = "policy_bundles"

    version_tag: Mapped[str] = mapped_column(String(32), nullable=False, unique=True, index=True)
    version_order: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="STAGED"
    )  # STAGED | ACTIVE | SUPERSEDED | REJECTED
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, index=True)
    source_kind: Mapped[str] = mapped_column(
        String(40), nullable=False, default="MOCK_PACK"
    )  # MOCK_PACK | UPLOAD | BASELINE_SEED
    source_path: Mapped[str | None] = mapped_column(Text)
    bundle_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    file_checksums_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    summary_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    validation_report_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    notes: Mapped[str | None] = mapped_column(Text)
    applied_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    applied_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    superseded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PolicyFieldDefinition(Base, UUIDPrimaryKeyMixin):
    """Dynamic complaint schema field definition sourced from fields.csv."""

    __tablename__ = "policy_field_definitions"
    __table_args__ = (
        UniqueConstraint("bundle_id", "field_id", name="uq_policy_field_bundle_fid"),
    )

    bundle_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("policy_bundles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    field_id: Mapped[str] = mapped_column(String(80), nullable=False)
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    field_type: Mapped[str] = mapped_column(
        String(32), nullable=False
    )  # text | integer | boolean | enum
    constraint_raw: Mapped[str | None] = mapped_column(Text)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class PolicyCategorySnapshot(Base, UUIDPrimaryKeyMixin):
    """Extended category policy snapshot per bundle (adds required_fields, evidence_mode, escalation_hours)."""

    __tablename__ = "policy_category_snapshots"
    __table_args__ = (
        UniqueConstraint("bundle_id", "source_category_id", name="uq_policy_cat_bundle_cid"),
    )

    bundle_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("policy_bundles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    source_category_id: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    category_name: Mapped[str] = mapped_column(Text, nullable=False)
    subcategory_name: Mapped[str | None] = mapped_column(Text)
    responsible_department_id: Mapped[str] = mapped_column(String(40), nullable=False)
    responsible_department_name: Mapped[str] = mapped_column(Text, nullable=False)
    default_assignee: Mapped[str | None] = mapped_column(Text)
    sla_days: Mapped[int] = mapped_column(Integer, nullable=False)
    sensitive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    identity_hiding: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    default_priority: Mapped[str] = mapped_column(String(20), nullable=False, default="MEDIUM")
    auto_resolution_allowed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    policy_note: Mapped[str | None] = mapped_column(Text)
    required_fields_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    evidence_mode: Mapped[str | None] = mapped_column(String(40))  # before_after | officer_note
    escalation_first_hours: Mapped[int | None] = mapped_column(Integer)
    escalation_second_hours: Mapped[int | None] = mapped_column(Integer)


class PolicyLocalRule(Base, UUIDPrimaryKeyMixin):
    """Taluka-specific routing/SLA/review override sourced from local_rules.csv."""

    __tablename__ = "policy_local_rules"
    __table_args__ = (
        UniqueConstraint(
            "bundle_id",
            "source_category_id",
            "taluka_key",
            name="uq_policy_local_rule_bundle_cat_taluka",
        ),
    )

    bundle_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("policy_bundles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    source_category_id: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    taluka: Mapped[str] = mapped_column(String(120), nullable=False)
    taluka_key: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    department_id: Mapped[str] = mapped_column(String(40), nullable=False)
    sla_days: Mapped[int] = mapped_column(Integer, nullable=False)
    require_review: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class GrievanceDynamicAnswer(Base, UUIDPrimaryKeyMixin):
    """Stores answers to dynamic schema questions per grievance without altering core columns."""

    __tablename__ = "grievance_dynamic_answers"
    __table_args__ = (
        UniqueConstraint("grievance_id", "field_id", name="uq_grv_dyn_answer_grv_field"),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    field_id: Mapped[str] = mapped_column(String(80), nullable=False)
    value_json: Mapped[dict | list | str | int | bool | None] = mapped_column(
        JSON_VARIANT, nullable=True
    )
    schema_bundle_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("policy_bundles.id", ondelete="SET NULL")
    )
    is_valid: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    validation_error: Mapped[str | None] = mapped_column(Text)
    answered_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    answered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class GrievancePolicyMigration(Base, UUIDPrimaryKeyMixin):
    """Immutable per-case live migration record + idempotency lock preventing duplicate WorkOrders."""

    __tablename__ = "grievance_policy_migrations"
    __table_args__ = (
        Index("ix_grv_policy_mig_grv_bundle", "grievance_id", "bundle_id"),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    bundle_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("policy_bundles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    # Deterministic lock: f"{grievance_id}:{version_tag}:{new_department_code}"
    idempotency_key: Mapped[str] = mapped_column(String(200), nullable=False, unique=True)
    old_department_code: Mapped[str | None] = mapped_column(String(40))
    new_department_code: Mapped[str | None] = mapped_column(String(40))
    department_changed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    old_sla_days: Mapped[int | None] = mapped_column(Integer)
    new_sla_days: Mapped[int | None] = mapped_column(Integer)
    old_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    new_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    overdue_after_recalc: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    rule_source: Mapped[str] = mapped_column(
        String(32), nullable=False, default="CATEGORY_DEFAULT"
    )  # CATEGORY_DEFAULT | LOCAL_RULE
    require_review: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    evidence_mode: Mapped[str | None] = mapped_column(String(40))
    escalation_hours_json: Mapped[dict | None] = mapped_column(JSON_VARIANT)
    missing_fields_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    invalid_fields_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    work_order_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("work_orders.id", ondelete="SET NULL")
    )
    migrated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class PolicyBundleRejection(Base, UUIDPrimaryKeyMixin):
    """Audit record of rejected/invalid policy update attempts while keeping previous rules active."""

    __tablename__ = "policy_bundle_rejections"

    attempt_tag: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    source_filename: Mapped[str | None] = mapped_column(String(200))
    file_checksum: Mapped[str | None] = mapped_column(String(64))
    kept_active_version: Mapped[str | None] = mapped_column(String(32))
    error_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    errors_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    attempted_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    attempted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
