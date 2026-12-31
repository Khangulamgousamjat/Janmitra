"""Extension 03 (HackFusion 4.0): Multi-Department Task Dependencies & Hand-Off Loop Models.

Purely additive tables — zero destructive changes to existing V1/Ext01/Ext02 schema.
Supports:
- Linked tasks under a single parent grievance (owner dept, assignee, deadline, status, required)
- Directed Acyclic Graph (DAG) task dependencies (parallel READY vs prerequisite BLOCKED)
- Immutable transfer history + unchanged A -> B -> A loop circuit-breaker escalating to Senior Officer (D020)
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin, utcnow


class GrievanceTask(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """A linked department task belonging to a single parent grievance."""

    __tablename__ = "grievance_tasks"
    __table_args__ = (
        UniqueConstraint("grievance_id", "task_code", name="uq_grv_task_code"),
        Index("ix_grv_tasks_grv_status", "grievance_id", "status"),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    task_code: Mapped[str] = mapped_column(String(24), nullable=False)  # T1, T2, T3...
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    owner_department_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False
    )
    owner_department_code: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    assignee_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )

    # Clear interim accountability populated immediately when a hand-off loop stops
    senior_owner_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    senior_department_code: Mapped[str | None] = mapped_column(String(40))
    escalation_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("escalations.id", ondelete="SET NULL")
    )

    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="READY"
    )  # READY | BLOCKED | IN_PROGRESS | COMPLETED | ESCALATED_LOOP_STOPPED | CANCELLED_BY_SENIOR

    progress_note: Mapped[str | None] = mapped_column(Text)
    progress_fingerprint: Mapped[str] = mapped_column(String(64), nullable=False)
    progress_version: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    transfer_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    loop_detected: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    completed_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    # Extension 03 Update: Multi-Department Job Scheduling & Clash Prevention (purely additive)
    scheduled_start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    scheduled_end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    estimated_duration_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    buffer_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    work_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default="GENERAL"
    )  # GENERAL | UNDERGROUND_UTILITY | WATER_EXCAVATION | LIVE_ELECTRICAL | ROAD_PAVING | SANITATION
    access_mode: Mapped[str] = mapped_column(
        String(32), nullable=False, default="SHARED_SITE"
    )  # EXCLUSIVE_DIG | SHARED_SITE | NON_INTRUSIVE
    site_key: Mapped[str | None] = mapped_column(String(120), index=True)
    site_lat: Mapped[float | None] = mapped_column(Float)
    site_lng: Mapped[float | None] = mapped_column(Float)
    resource_tag: Mapped[str | None] = mapped_column(String(48), index=True)
    schedule_priority_score: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    defer_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_critical_path: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    schedule_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="UNSCHEDULED"
    )  # UNSCHEDULED | SCHEDULED | CLASH_HOLD | ESCALATED_CLASH | OVERRIDE_APPROVED
    schedule_locked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    emergency_24x7: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class GrievanceTaskDependency(Base, UUIDPrimaryKeyMixin):
    """Directed prerequisite edge: `task_id` must wait until `depends_on_task_id` completes."""

    __tablename__ = "grievance_task_dependencies"
    __table_args__ = (
        UniqueConstraint("task_id", "depends_on_task_id", name="uq_task_dep_edge"),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    task_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    depends_on_task_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class GrievanceTaskTransfer(Base, UUIDPrimaryKeyMixin):
    """Immutable transfer history for each task (tracks unchanged A -> B -> A loops)."""

    __tablename__ = "grievance_task_transfers"
    __table_args__ = (
        Index("ix_task_transfers_task_hop", "task_id", "hop_no"),
    )

    task_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    hop_no: Mapped[int] = mapped_column(Integer, nullable=False)
    from_department_code: Mapped[str] = mapped_column(String(40), nullable=False)
    to_department_code: Mapped[str] = mapped_column(String(40), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    progress_made: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    progress_note_snapshot: Mapped[str | None] = mapped_column(Text)
    progress_fingerprint_before: Mapped[str] = mapped_column(String(64), nullable=False)
    progress_fingerprint_after: Mapped[str] = mapped_column(String(64), nullable=False)
    outcome: Mapped[str] = mapped_column(
        String(40), nullable=False
    )  # ACCEPTED | BLOCKED_LOOP_STOPPED | SENIOR_REASSIGNED
    triggered_escalation_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("escalations.id", ondelete="SET NULL")
    )
    transferred_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    transferred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class DepartmentResourceLimit(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Configurable concurrent crew/equipment caps & municipal working hours per department."""

    __tablename__ = "department_resource_limits"
    __table_args__ = (
        UniqueConstraint("department_code", "resource_tag", name="uq_dept_resource_tag"),
    )

    department_code: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    resource_tag: Mapped[str] = mapped_column(
        String(48), nullable=False, default="CREW"
    )  # CREW | EXCAVATOR | LADDER_VAN | JETTING_TRUCK | PAVER_MACHINE
    max_concurrent: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    work_start_hour: Mapped[int] = mapped_column(Integer, nullable=False, default=8)
    work_end_hour: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )


class TaskClashEvent(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Immutable audit record of detected multi-department scheduling clashes & resolutions."""

    __tablename__ = "task_clash_events"
    __table_args__ = (
        Index("ix_task_clash_status_sev", "status", "severity"),
        Index("ix_task_clash_pair", "task_a_id", "task_b_id", "clash_type"),
    )

    task_a_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    task_b_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievance_tasks.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    grievance_a_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievances.id", ondelete="CASCADE"), nullable=False
    )
    grievance_b_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievances.id", ondelete="CASCADE"), nullable=False
    )
    clash_type: Mapped[str] = mapped_column(
        String(48), nullable=False
    )  # SEQUENCE_DEPENDENCY_CLASH | SITE_EXCLUSION_CLASH | ANTI_REDIG_SEQUENCE_CLASH | SAFETY_HAZARD_CLASH | RESOURCE_CAPACITY_CLASH
    severity: Mapped[str] = mapped_column(
        String(20), nullable=False
    )  # MEDIUM | HIGH | CRITICAL
    overlap_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    overlap_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    site_match_reason: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="OPEN"
    )  # OPEN | AUTO_RESOLVED | SENIOR_OVERRIDDEN | ESCALATED
    winning_task_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievance_tasks.id", ondelete="SET NULL")
    )
    shifted_task_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievance_tasks.id", ondelete="SET NULL")
    )
    old_window_text: Mapped[str | None] = mapped_column(String(120))
    new_window_text: Mapped[str | None] = mapped_column(String(120))
    resolution_note: Mapped[str | None] = mapped_column(Text)
    escalation_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("escalations.id", ondelete="SET NULL")
    )
    resolved_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
