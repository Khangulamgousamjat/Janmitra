"""Extension 06 (HackFusion 4.0): Recurring Hotspots & Root-Cause Analysis Model.

Purely additive table — zero destructive changes to existing schema.
Separates repeated incidents over time (after earlier repairs) from multiple reports of
one single incident, cites exact case IDs/dates/broad locations (zero PII), states explicit
uncertainty, and proposes preventive inspections for human officer review.
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPrimaryKeyMixin, utcnow

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class HotspotAnalysis(Base, UUIDPrimaryKeyMixin):
    """Persisted recurring-hotspot assessment & preventive-inspection proposal."""

    __tablename__ = "hotspot_analyses"

    hotspot_key: Mapped[str] = mapped_column(String(220), nullable=False, unique=True, index=True)
    taluka: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    locality: Mapped[str] = mapped_column(String(160), nullable=False)

    pattern_type: Mapped[str] = mapped_column(
        String(40), nullable=False
    )  # RECURRING_HOTSPOT | SINGLE_INCIDENT_BURST | INSUFFICIENT_DATA
    is_recurring: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    report_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    distinct_episode_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    prior_repairs_between_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    span_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    categories_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    cited_cases_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    root_cause_hypothesis: Mapped[str] = mapped_column(Text, nullable=False)
    uncertainty_note: Mapped[str] = mapped_column(Text, nullable=False)
    confidence_level: Mapped[str] = mapped_column(
        String(20), nullable=False, default="LOW"
    )  # LOW | MEDIUM | HIGH
    preventive_inspection_json: Mapped[dict] = mapped_column(
        JSON_VARIANT, nullable=False, default=dict
    )

    review_status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="PENDING_REVIEW"
    )  # PENDING_REVIEW | INSPECTION_APPROVED | DISMISSED
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_reason: Mapped[str | None] = mapped_column(Text)
    analyzed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
