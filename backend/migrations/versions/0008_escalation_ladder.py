"""Extension 07 (HackFusion 4.0): 3-Tier Reopening & SLA Escalation Ladder Table.

Revision ID: 0008_escalation_ladder
Revises: 0007_recurring_hotspots_root_causes
Create Date: 2026-12-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008_escalation_ladder"
down_revision: str | None = "0007_recurring_hotspots_root_causes"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "grievance_escalation_steps",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("step_no", sa.Integer(), nullable=False),
        sa.Column("trigger_type", sa.String(length=40), nullable=False),
        sa.Column("trigger_key", sa.String(length=220), nullable=False, unique=True),
        sa.Column("from_level", sa.String(length=40), nullable=False),
        sa.Column("to_level", sa.String(length=40), nullable=False),
        sa.Column(
            "from_owner_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("from_owner_name", sa.String(length=160), nullable=True),
        sa.Column(
            "to_owner_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("to_owner_name", sa.String(length=160), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("original_submitted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("previous_due_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("next_due_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("evidence_count_snapshot", sa.Integer(), nullable=False, server_default="0"),
        sa.Column(
            "escalation_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("escalations.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "notification_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("notifications.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "flagged_human_intervention", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("triggered_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_grievance_escalation_steps_grievance_id",
        "grievance_escalation_steps",
        ["grievance_id"],
    )
    op.create_index(
        "ix_esc_steps_grv_step",
        "grievance_escalation_steps",
        ["grievance_id", "step_no"],
    )


def downgrade() -> None:
    op.drop_table("grievance_escalation_steps")
