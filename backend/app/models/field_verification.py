"""Extension 04 (HackFusion 4.0): Field Verification & Anti-Spoofing Model.

Purely additive table — zero destructive changes to existing V1/Ext01/Ext02/Ext03 schema.
Core invariant:
- `ai_proves_repair` is ALWAYS False
- `requires_human_reviewer` is ALWAYS True
- Missing timestamps / unclear images go into `uncertain_json` (request more evidence, NEVER prove cheating)
"""

import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Float,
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


class EvidenceVerification(Base, UUIDPrimaryKeyMixin):
    """Immutable anti-spoofing comparison record between before/after field evidence."""

    __tablename__ = "evidence_verifications"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    resolution_record_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("resolution_records.id", ondelete="SET NULL")
    )
    before_evidence_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("evidence_files.id", ondelete="SET NULL")
    )
    after_evidence_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("evidence_files.id", ondelete="SET NULL")
    )

    before_sha256: Mapped[str | None] = mapped_column(String(64))
    after_sha256: Mapped[str | None] = mapped_column(String(64), index=True)
    before_dhash: Mapped[str | None] = mapped_column(String(32))
    after_dhash: Mapped[str | None] = mapped_column(String(32), index=True)

    visual_change_score: Mapped[float | None] = mapped_column(Float)
    hash_hamming_distance: Mapped[int | None] = mapped_column(Integer)
    crop_similarity_score: Mapped[float | None] = mapped_column(Float)
    gps_distance_meters: Mapped[float | None] = mapped_column(Float)
    timestamp_delta_minutes: Mapped[float | None] = mapped_column(Float)

    matched_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    suspicious_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)
    uncertain_json: Mapped[list] = mapped_column(JSON_VARIANT, nullable=False, default=list)

    recommended_outcome: Mapped[str] = mapped_column(
        String(60), nullable=False, default="REQUEST_MORE_EVIDENCE"
    )  # PLAUSIBLE_REPAIR_PENDING_HUMAN_REVIEW | REQUEST_MORE_EVIDENCE | SEND_TO_HUMAN_REVIEW_SUSPICIOUS
    explanation_summary: Mapped[str] = mapped_column(Text, nullable=False)

    # Hard non-negotiable guardrails
    ai_proves_repair: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    requires_human_reviewer: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    # Human reviewer decision
    human_review_status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="PENDING"
    )  # PENDING | APPROVED_REPAIR | MORE_EVIDENCE_REQUESTED | REJECTED_REDO
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_reason: Mapped[str | None] = mapped_column(Text)

    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
