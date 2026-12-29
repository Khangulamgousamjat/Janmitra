"""Extension 07 (HackFusion 4.0): Reopening & 3-Tier SLA Escalation Ladder Model.

Purely additive table — zero destructive changes to existing schema.
Tracks every dispute reopen & missed-deadline escalation under the SAME grievance ID:
DUTY_OFFICER -> SUPERVISOR -> SENIOR_OFFICER -> HUMAN_INTERVENTION.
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
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPrimaryKeyMixin, utcnow


class GrievanceEscalationStep(Base, UUIDPrimaryKeyMixin):
    """Immutable escalation hop preserving original age, evidence count & prior deadlines."""

    __tablename__ = "grievance_escalation_steps"
    __table_args__ = (
        Index("ix_esc_steps_grv_step", "grievance_id", "step_no"),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    step_no: Mapped[int] = mapped_column(Integer, nullable=False)
    trigger_type: Mapped[str] = mapped_column(
        String(40), nullable=False
    )  # CITIZEN_DISPUTE | SLA_MISSED
    # Deterministic idempotency lock ensuring each trigger is processed STRICTLY ONCE
    trigger_key: Mapped[str] = mapped_column(String(220), nullable=False, unique=True)

    from_level: Mapped[str] = mapped_column(String(40), nullable=False)
    to_level: Mapped[str] = mapped_column(String(40), nullable=False)
    from_owner_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    from_owner_name: Mapped[str | None] = mapped_column(String(160))
    to_owner_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    to_owner_name: Mapped[str] = mapped_column(String(160), nullable=False)

    reason: Mapped[str] = mapped_column(Text, nullable=False)
    original_submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    previous_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    next_due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    evidence_count_snapshot: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    escalation_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("escalations.id", ondelete="SET NULL")
    )
    notification_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("notifications.id", ondelete="SET NULL")
    )
    flagged_human_intervention: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    triggered_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
