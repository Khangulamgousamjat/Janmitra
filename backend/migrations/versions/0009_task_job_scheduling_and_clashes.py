"""Extension 03 Update: Multi-Department Job Scheduling & Clash Prevention Tables.

Revision ID: 0009_task_job_scheduling
Revises: 0008_escalation_ladder
Create Date: 2026-12-31
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009_task_job_scheduling"
down_revision: str | None = "0008_escalation_ladder"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Additive nullable/defaulted columns on existing grievance_tasks
    op.add_column(
        "grievance_tasks",
        sa.Column("scheduled_start_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("scheduled_end_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("estimated_duration_hours", sa.Integer(), nullable=False, server_default="4"),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("buffer_hours", sa.Integer(), nullable=False, server_default="2"),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("work_type", sa.String(length=40), nullable=False, server_default="GENERAL"),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column(
            "access_mode", sa.String(length=32), nullable=False, server_default="SHARED_SITE"
        ),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("site_key", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("site_lat", sa.Float(), nullable=True),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("site_lng", sa.Float(), nullable=True),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("resource_tag", sa.String(length=48), nullable=True),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("schedule_priority_score", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("defer_count", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("is_critical_path", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column(
            "schedule_status",
            sa.String(length=32),
            nullable=False,
            server_default="UNSCHEDULED",
        ),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("schedule_locked", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "grievance_tasks",
        sa.Column("emergency_24x7", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_index(
        "ix_grievance_tasks_scheduled_start_at", "grievance_tasks", ["scheduled_start_at"]
    )
    op.create_index(
        "ix_grievance_tasks_scheduled_end_at", "grievance_tasks", ["scheduled_end_at"]
    )
    op.create_index("ix_grievance_tasks_site_key", "grievance_tasks", ["site_key"])
    op.create_index("ix_grievance_tasks_resource_tag", "grievance_tasks", ["resource_tag"])

    op.create_table(
        "department_resource_limits",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("department_code", sa.String(length=40), nullable=False),
        sa.Column(
            "resource_tag", sa.String(length=48), nullable=False, server_default="CREW"
        ),
        sa.Column("max_concurrent", sa.Integer(), nullable=False, server_default="2"),
        sa.Column("work_start_hour", sa.Integer(), nullable=False, server_default="8"),
        sa.Column("work_end_hour", sa.Integer(), nullable=False, server_default="20"),
        sa.Column(
            "updated_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("department_code", "resource_tag", name="uq_dept_resource_tag"),
    )
    op.create_index(
        "ix_department_resource_limits_department_code",
        "department_resource_limits",
        ["department_code"],
    )

    op.create_table(
        "task_clash_events",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "task_a_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "task_b_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "grievance_a_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "grievance_b_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievances.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("clash_type", sa.String(length=48), nullable=False),
        sa.Column("severity", sa.String(length=20), nullable=False),
        sa.Column("overlap_start", sa.DateTime(timezone=True), nullable=True),
        sa.Column("overlap_end", sa.DateTime(timezone=True), nullable=True),
        sa.Column("site_match_reason", sa.String(length=200), nullable=True),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="OPEN"),
        sa.Column(
            "winning_task_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievance_tasks.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "shifted_task_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("grievance_tasks.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("old_window_text", sa.String(length=120), nullable=True),
        sa.Column("new_window_text", sa.String(length=120), nullable=True),
        sa.Column("resolution_note", sa.Text(), nullable=True),
        sa.Column(
            "escalation_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("escalations.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "resolved_by",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_task_clash_events_task_a_id", "task_clash_events", ["task_a_id"])
    op.create_index("ix_task_clash_events_task_b_id", "task_clash_events", ["task_b_id"])
    op.create_index("ix_task_clash_status_sev", "task_clash_events", ["status", "severity"])
    op.create_index(
        "ix_task_clash_pair", "task_clash_events", ["task_a_id", "task_b_id", "clash_type"]
    )


def downgrade() -> None:
    op.drop_table("task_clash_events")
    op.drop_table("department_resource_limits")
    op.drop_index("ix_grievance_tasks_resource_tag", table_name="grievance_tasks")
    op.drop_index("ix_grievance_tasks_site_key", table_name="grievance_tasks")
    op.drop_index("ix_grievance_tasks_scheduled_end_at", table_name="grievance_tasks")
    op.drop_index("ix_grievance_tasks_scheduled_start_at", table_name="grievance_tasks")
    for col in (
        "emergency_24x7",
        "schedule_locked",
        "schedule_status",
        "is_critical_path",
        "defer_count",
        "schedule_priority_score",
        "resource_tag",
        "site_lng",
        "site_lat",
        "site_key",
        "access_mode",
        "work_type",
        "buffer_hours",
        "estimated_duration_hours",
        "scheduled_end_at",
        "scheduled_start_at",
    ):
        op.drop_column("grievance_tasks", col)
