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
