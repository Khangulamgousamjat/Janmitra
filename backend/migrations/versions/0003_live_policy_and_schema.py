"""Extension 01 (HackFusion 4.0): Additive Live Policy & Schema Versioning Tables.

Revision ID: 0003_live_policy_and_schema
Revises: 0002_rls_policies
Create Date: 2026-12-29
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0003_live_policy_and_schema"
down_revision: str | None = "0002_rls_policies"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JSON_VARIANT = sa.JSON().with_variant(JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "policy_bundles",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("version_tag", sa.String(length=32), nullable=False, unique=True),
        sa.Column("version_order", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="STAGED"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("source_kind", sa.String(length=40), nullable=False, server_default="MOCK_PACK"),
        sa.Column("source_path", sa.Text(), nullable=True),
        sa.Column("bundle_checksum", sa.String(length=64), nullable=False),
        sa.Column("file_checksums_json", JSON_VARIANT, nullable=False),
        sa.Column("summary_json", JSON_VARIANT, nullable=False),
        sa.Column("validation_report_json", JSON_VARIANT, nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "applied_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("applied_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("superseded_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_policy_bundles_version_tag", "policy_bundles", ["version_tag"], unique=True)
    op.create_index("ix_policy_bundles_version_order", "policy_bundles", ["version_order"])
    op.create_index("ix_policy_bundles_is_active", "policy_bundles", ["is_active"])

    op.create_table(
        "policy_field_definitions",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "bundle_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("policy_bundles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("field_id", sa.String(length=80), nullable=False),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("field_type", sa.String(length=32), nullable=False),
        sa.Column("constraint_raw", sa.Text(), nullable=True),
        sa.Column("display_order", sa.Integer(), nullable=False, server_default="0"),
        sa.UniqueConstraint("bundle_id", "field_id", name="uq_policy_field_bundle_fid"),
    )
    op.create_index(
        "ix_policy_field_definitions_bundle_id", "policy_field_definitions", ["bundle_id"]
    )

    op.create_table(
        "policy_category_snapshots",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "bundle_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("policy_bundles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("source_category_id", sa.String(length=40), nullable=False),
        sa.Column("category_name", sa.Text(), nullable=False),
        sa.Column("subcategory_name", sa.Text(), nullable=True),
        sa.Column("responsible_department_id", sa.String(length=40), nullable=False),
        sa.Column("responsible_department_name", sa.Text(), nullable=False),
        sa.Column("default_assignee", sa.Text(), nullable=True),
        sa.Column("sla_days", sa.Integer(), nullable=False),
        sa.Column("sensitive", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("identity_hiding", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("default_priority", sa.String(length=20), nullable=False, server_default="MEDIUM"),
        sa.Column(
            "auto_resolution_allowed", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("policy_note", sa.Text(), nullable=True),
        sa.Column("required_fields_json", JSON_VARIANT, nullable=False),
        sa.Column("evidence_mode", sa.String(length=40), nullable=True),
        sa.Column("escalation_first_hours", sa.Integer(), nullable=True),
        sa.Column("escalation_second_hours", sa.Integer(), nullable=True),
        sa.UniqueConstraint("bundle_id", "source_category_id", name="uq_policy_cat_bundle_cid"),
    )
    op.create_index(
        "ix_policy_category_snapshots_bundle_id", "policy_category_snapshots", ["bundle_id"]
    )
    op.create_index(
        "ix_policy_category_snapshots_source_category_id",
        "policy_category_snapshots",
        ["source_category_id"],
    )

    op.create_table(
        "policy_local_rules",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "bundle_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("policy_bundles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("source_category_id", sa.String(length=40), nullable=False),
        sa.Column("taluka", sa.String(length=120), nullable=False),
        sa.Column("taluka_key", sa.String(length=120), nullable=False),
        sa.Column("department_id", sa.String(length=40), nullable=False),
        sa.Column("sla_days", sa.Integer(), nullable=False),
        sa.Column("require_review", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.UniqueConstraint(
            "bundle_id",
            "source_category_id",
            "taluka_key",
            name="uq_policy_local_rule_bundle_cat_taluka",
        ),
    )
    op.create_index("ix_policy_local_rules_bundle_id", "policy_local_rules", ["bundle_id"])
    op.create_index(
        "ix_policy_local_rules_source_category_id", "policy_local_rules", ["source_category_id"]
    )
    op.create_index("ix_policy_local_rules_taluka_key", "policy_local_rules", ["taluka_key"])

    op.create_table(
        "grievance_dynamic_answers",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("field_id", sa.String(length=80), nullable=False),
        sa.Column("value_json", JSON_VARIANT, nullable=True),
        sa.Column(
            "schema_bundle_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("policy_bundles.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("is_valid", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("validation_error", sa.Text(), nullable=True),
        sa.Column(
            "answered_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("answered_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("grievance_id", "field_id", name="uq_grv_dyn_answer_grv_field"),
    )
    op.create_index(
        "ix_grievance_dynamic_answers_grievance_id", "grievance_dynamic_answers", ["grievance_id"]
    )

    op.create_table(
        "grievance_policy_migrations",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "bundle_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("policy_bundles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("idempotency_key", sa.String(length=200), nullable=False, unique=True),
        sa.Column("old_department_code", sa.String(length=40), nullable=True),
        sa.Column("new_department_code", sa.String(length=40), nullable=True),
        sa.Column("department_changed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("old_sla_days", sa.Integer(), nullable=True),
        sa.Column("new_sla_days", sa.Integer(), nullable=True),
        sa.Column("old_due_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("new_due_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("overdue_after_recalc", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "rule_source", sa.String(length=32), nullable=False, server_default="CATEGORY_DEFAULT"
        ),
        sa.Column("require_review", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("evidence_mode", sa.String(length=40), nullable=True),
        sa.Column("escalation_hours_json", JSON_VARIANT, nullable=True),
        sa.Column("missing_fields_json", JSON_VARIANT, nullable=False),
        sa.Column("invalid_fields_json", JSON_VARIANT, nullable=False),
        sa.Column(
            "work_order_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("work_orders.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("migrated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_grievance_policy_migrations_grievance_id",
        "grievance_policy_migrations",
        ["grievance_id"],
    )
    op.create_index(
        "ix_grievance_policy_migrations_bundle_id", "grievance_policy_migrations", ["bundle_id"]
    )
    op.create_index(
        "ix_grv_policy_mig_grv_bundle",
        "grievance_policy_migrations",
        ["grievance_id", "bundle_id"],
    )

    op.create_table(
        "policy_bundle_rejections",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("attempt_tag", sa.String(length=80), nullable=False),
        sa.Column("source_filename", sa.String(length=200), nullable=True),
        sa.Column("file_checksum", sa.String(length=64), nullable=True),
        sa.Column("kept_active_version", sa.String(length=32), nullable=True),
        sa.Column("error_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("errors_json", JSON_VARIANT, nullable=False),
        sa.Column(
            "attempted_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("attempted_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_policy_bundle_rejections_attempt_tag", "policy_bundle_rejections", ["attempt_tag"]
    )


def downgrade() -> None:
    op.drop_table("policy_bundle_rejections")
    op.drop_table("grievance_policy_migrations")
    op.drop_table("grievance_dynamic_answers")
    op.drop_table("policy_local_rules")
    op.drop_table("policy_category_snapshots")
    op.drop_table("policy_field_definitions")
    op.drop_table("policy_bundles")
