"""Extension 06 (HackFusion 4.0): Recurring Hotspots & Root-Cause Analysis Table.

Revision ID: 0007_recurring_hotspots_root_causes
Revises: 0006_silent_citizens_and_offline_sync
Create Date: 2026-12-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0007_recurring_hotspots_root_causes"
down_revision: str | None = "0006_silent_citizens_and_offline_sync"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

JSON_VARIANT = sa.JSON().with_variant(JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "hotspot_analyses",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("hotspot_key", sa.String(length=220), nullable=False, unique=True),
        sa.Column("taluka", sa.String(length=120), nullable=False),
        sa.Column("locality", sa.String(length=160), nullable=False),
        sa.Column("pattern_type", sa.String(length=40), nullable=False),
        sa.Column("is_recurring", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("report_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("distinct_episode_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("prior_repairs_between_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("span_days", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("categories_json", JSON_VARIANT, nullable=False),
        sa.Column("cited_cases_json", JSON_VARIANT, nullable=False),
        sa.Column("root_cause_hypothesis", sa.Text(), nullable=False),
        sa.Column("uncertainty_note", sa.Text(), nullable=False),
        sa.Column("confidence_level", sa.String(length=20), nullable=False, server_default="LOW"),
        sa.Column("preventive_inspection_json", JSON_VARIANT, nullable=False),
        sa.Column(
            "review_status", sa.String(length=40), nullable=False, server_default="PENDING_REVIEW"
        ),
        sa.Column(
            "reviewed_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("review_reason", sa.Text(), nullable=True),
        sa.Column("analyzed_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_hotspot_analyses_hotspot_key", "hotspot_analyses", ["hotspot_key"], unique=True)
    op.create_index("ix_hotspot_analyses_taluka", "hotspot_analyses", ["taluka"])


def downgrade() -> None:
    op.drop_table("hotspot_analyses")
