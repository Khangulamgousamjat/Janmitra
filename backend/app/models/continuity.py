"""Extension 05 (HackFusion 4.0): Silent Citizens & Poor Connectivity Models.

Purely additive table — zero destructive changes to existing schema.
Core invariants:
- `silence_treated_as_agreement` is ALWAYS False
- `case_auto_closed` is ALWAYS False
- Unique `idempotency_key` prevents duplicate reminders/escalations across repeated sweeps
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
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPrimaryKeyMixin, utcnow


class CitizenFollowUpReminder(Base, UUIDPrimaryKeyMixin):
    """Idempotent reminder & silence-handling audit record per grievance."""

    __tablename__ = "citizen_follow_up_reminders"
    __table_args__ = (
        Index("ix_follow_up_rem_grv_stage", "grievance_id", "trigger_kind", "reminder_stage"),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    clarification_request_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("clarification_requests.id", ondelete="SET NULL")
    )
    trigger_kind: Mapped[str] = mapped_column(
        String(60), nullable=False
    )  # UNANSWERED_CLARIFICATION | UNCONFIRMED_RESOLUTION
    reminder_stage: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    idempotency_key: Mapped[str] = mapped_column(String(220), nullable=False, unique=True)
    channel: Mapped[str] = mapped_column(String(32), nullable=False, default="EMAIL")
    notification_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("notifications.id", ondelete="SET NULL")
    )
    escalation_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("escalations.id", ondelete="SET NULL")
    )
    # Non-negotiable proof fields: silence NEVER counts as agreement or triggers auto-close
    silence_treated_as_agreement: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    case_auto_closed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sent_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
