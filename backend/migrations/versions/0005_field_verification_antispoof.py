"""Extension 04 (HackFusion 4.0): Field Verification & Anti-Spoofing Table.

Revision ID: 0005_field_verification_antispoof
Revises: 0004_task_dependencies_and_loops
Create Date: 2026-12-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0005_field_verification_antispoof"
down_revision: str | None = "0004_task_dependencies_and_loops"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JSON_VARIANT = sa.JSON().with_variant(JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "evidence_verifications",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "resolution_record_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("resolution_records.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "before_evidence_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("evidence_files.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "after_evidence_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("evidence_files.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("before_sha256", sa.String(length=64), nullable=True),
        sa.Column("after_sha256", sa.String(length=64), nullable=True),
        sa.Column("before_dhash", sa.String(length=32), nullable=True),
        sa.Column("after_dhash", sa.String(length=32), nullable=True),
        sa.Column("visual_change_score", sa.Float(), nullable=True),
        sa.Column("hash_hamming_distance", sa.Integer(), nullable=True),
        sa.Column("crop_similarity_score", sa.Float(), nullable=True),
        sa.Column("gps_distance_meters", sa.Float(), nullable=True),
        sa.Column("timestamp_delta_minutes", sa.Float(), nullable=True),
        sa.Column("matched_json", JSON_VARIANT, nullable=False),
        sa.Column("suspicious_json", JSON_VARIANT, nullable=False),
        sa.Column("uncertain_json", JSON_VARIANT, nullable=False),
        sa.Column("recommended_outcome", sa.String(length=60), nullable=False),
        sa.Column("explanation_summary", sa.Text(), nullable=False),
        sa.Column("ai_proves_repair", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("requires_human_reviewer", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "human_review_status", sa.String(length=40), nullable=False, server_default="PENDING"
        ),
        sa.Column(
            "reviewed_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("review_reason", sa.Text(), nullable=True),
        sa.Column(
            "created_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_evidence_verifications_grievance_id", "evidence_verifications", ["grievance_id"]
    )
    op.create_index(
        "ix_evidence_verifications_after_sha256", "evidence_verifications", ["after_sha256"]
    )
    op.create_index(
        "ix_evidence_verifications_after_dhash", "evidence_verifications", ["after_dhash"]
    )


def downgrade() -> None:
    op.drop_table("evidence_verifications")
