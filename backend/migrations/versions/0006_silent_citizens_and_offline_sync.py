"""Extension 05 (HackFusion 4.0): Silent Citizens & Offline Continuity Table.

Revision ID: 0006_silent_citizens_and_offline_sync
Revises: 0005_field_verification_antispoof
Create Date: 2026-12-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006_silent_citizens_and_offline_sync"
down_revision: str | None = "0005_field_verification_antispoof"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "citizen_follow_up_reminders",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "clarification_request_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("clarification_requests.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("trigger_kind", sa.String(length=60), nullable=False),
        sa.Column("reminder_stage", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("idempotency_key", sa.String(length=220), nullable=False, unique=True),
        sa.Column("channel", sa.String(length=32), nullable=False, server_default="EMAIL"),
        sa.Column(
            "notification_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("notifications.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "escalation_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("escalations.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "silence_treated_as_agreement", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("case_auto_closed", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index(
        "ix_citizen_follow_up_reminders_grievance_id",
        "citizen_follow_up_reminders",
        ["grievance_id"],
    )
    op.create_index(
        "ix_follow_up_rem_grv_stage",
        "citizen_follow_up_reminders",
        ["grievance_id", "trigger_kind", "reminder_stage"],
    )


def downgrade() -> None:
    op.drop_table("citizen_follow_up_reminders")
