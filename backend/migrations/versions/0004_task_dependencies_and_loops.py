"""Extension 03 (HackFusion 4.0): Multi-Department Task Dependencies & Hand-Off Loop Tables.

Revision ID: 0004_task_dependencies_and_loops
Revises: 0003_live_policy_and_schema
Create Date: 2026-12-30
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004_task_dependencies_and_loops"
down_revision: str | None = "0003_live_policy_and_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "grievance_tasks",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("task_code", sa.String(length=24), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("required", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "owner_department_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("departments.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("owner_department_code", sa.String(length=40), nullable=False),
        sa.Column(
            "assignee_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "senior_owner_user_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("senior_department_code", sa.String(length=40), nullable=True),
        sa.Column(
            "escalation_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("escalations.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="READY"),
        sa.Column("progress_note", sa.Text(), nullable=True),
        sa.Column("progress_fingerprint", sa.String(length=64), nullable=False),
        sa.Column("progress_version", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("transfer_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("loop_detected", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column(
            "created_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "completed_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("grievance_id", "task_code", name="uq_grv_task_code"),
    )
    op.create_index("ix_grievance_tasks_grievance_id", "grievance_tasks", ["grievance_id"])
    op.create_index(
        "ix_grievance_tasks_owner_department_code", "grievance_tasks", ["owner_department_code"]
    )
    op.create_index("ix_grv_tasks_grv_status", "grievance_tasks", ["grievance_id", "status"])

    op.create_table(
        "grievance_task_dependencies",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "task_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "depends_on_task_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("task_id", "depends_on_task_id", name="uq_task_dep_edge"),
    )
    op.create_index(
        "ix_grievance_task_dependencies_grievance_id",
        "grievance_task_dependencies",
        ["grievance_id"],
    )
    op.create_index(
        "ix_grievance_task_dependencies_task_id", "grievance_task_dependencies", ["task_id"]
    )
    op.create_index(
        "ix_grievance_task_dependencies_depends_on_task_id",
        "grievance_task_dependencies",
        ["depends_on_task_id"],
    )

    op.create_table(
        "grievance_task_transfers",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "task_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "grievance_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("hop_no", sa.Integer(), nullable=False),
        sa.Column("from_department_code", sa.String(length=40), nullable=False),
        sa.Column("to_department_code", sa.String(length=40), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("progress_made", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("progress_note_snapshot", sa.Text(), nullable=True),
        sa.Column("progress_fingerprint_before", sa.String(length=64), nullable=False),
        sa.Column("progress_fingerprint_after", sa.String(length=64), nullable=False),
        sa.Column("outcome", sa.String(length=40), nullable=False),
        sa.Column(
            "triggered_escalation_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("escalations.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "transferred_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("transferred_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_grievance_task_transfers_task_id", "grievance_task_transfers", ["task_id"])
    op.create_index(
        "ix_grievance_task_transfers_grievance_id", "grievance_task_transfers", ["grievance_id"]
    )
    op.create_index(
        "ix_task_transfers_task_hop", "grievance_task_transfers", ["task_id", "hop_no"]
    )


def downgrade() -> None:
    op.drop_table("grievance_task_transfers")
    op.drop_table("grievance_task_dependencies")
    op.drop_table("grievance_tasks")
