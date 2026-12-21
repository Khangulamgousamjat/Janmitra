import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin, utcnow
from app.db.enums import (
    ActorType,
    AssignmentType,
    DisputeStatus,
    GrievanceStatus,
    PriorityLevel,
    SlaState,
    SubmissionMode,
)

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class GuestContact(Base, UUIDPrimaryKeyMixin):
    """Protected guest contact record — NEVER returned on public tracking endpoints."""

    __tablename__ = "guest_contacts"

    email_encrypted: Mapped[str] = mapped_column(Text, nullable=False)
    mobile_encrypted: Mapped[str] = mapped_column(Text, nullable=False)
    email_lookup_hash: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    mobile_lookup_hash: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class GrievanceDraft(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Pre-submission drafts — NO public Grievance ID or SLA starts here."""

    __tablename__ = "grievance_drafts"

    owner_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    guest_token_hash: Mapped[str | None] = mapped_column(String(128), unique=True)
    submission_mode: Mapped[SubmissionMode] = mapped_column(
        Enum(SubmissionMode, name="submission_mode_enum", native_enum=False), nullable=False
    )
    locale: Mapped[str] = mapped_column(String(10), nullable=False, default="en")
    payload_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Grievance(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "grievances"
    __table_args__ = (
        Index(
            "ix_grievances_dept_status_prio", "department_id", "status", "priority", "created_at"
        ),
        Index("ix_grievances_citizen_submitted", "citizen_user_id", "submitted_at"),
    )

    public_reference: Mapped[str] = mapped_column(
        String(40), nullable=False, unique=True, index=True
    )
    submission_mode: Mapped[SubmissionMode] = mapped_column(
        Enum(SubmissionMode, name="submission_mode_enum", native_enum=False), nullable=False
    )
    citizen_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    guest_contact_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("guest_contacts.id", ondelete="SET NULL")
    )
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    description_original: Mapped[str] = mapped_column(Text, nullable=False)
    description_language: Mapped[str] = mapped_column(String(10), nullable=False, default="en")
    description_normalized: Mapped[str | None] = mapped_column(Text)
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("categories.id", ondelete="RESTRICT")
    )
    department_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT")
    )
    policy_version_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("category_policy_versions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    jurisdiction_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="RESTRICT")
    )
    status: Mapped[GrievanceStatus] = mapped_column(
        Enum(GrievanceStatus, name="grievance_status_enum", native_enum=False),
        nullable=False,
        default=GrievanceStatus.SUBMITTED,
    )
    priority: Mapped[PriorityLevel] = mapped_column(
        Enum(PriorityLevel, name="priority_level_enum", native_enum=False),
        nullable=False,
        default=PriorityLevel.MEDIUM,
    )
    priority_reason: Mapped[str | None] = mapped_column(Text)
    sensitive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    identity_hiding: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    edit_window_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    withdrawn_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Optimistic locking counter (409 CONFLICT on concurrent updates)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)


class GrievanceRevision(Base, UUIDPrimaryKeyMixin):
    """Before/after history for 30-min citizen edits."""

    __tablename__ = "grievance_revisions"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    edited_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    before_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False)
    after_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False)
    edited_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class GrievanceLocation(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "grievance_locations"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    state_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="RESTRICT")
    )
    district_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="RESTRICT")
    )
    taluka_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="RESTRICT")
    )
    locality_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="RESTRICT")
    )
    ward_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="RESTRICT")
    )
    address_encrypted: Mapped[str | None] = mapped_column(Text)
    landmark_encrypted: Mapped[str | None] = mapped_column(Text)
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    geocode_precision: Mapped[str | None] = mapped_column(String(40))
    citizen_confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Declaration(Base, UUIDPrimaryKeyMixin):
    """Stores the 3 mandatory unticked declarations accepted before submission."""

    __tablename__ = "declarations"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    declaration_version: Mapped[str] = mapped_column(String(40), nullable=False)
    declaration_text_snapshot: Mapped[str] = mapped_column(Text, nullable=False)
    accuracy_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    evidence_relevance_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    consequences_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False)
    accepted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class GrievanceStatusHistory(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "grievance_status_history"
    __table_args__ = (Index("ix_status_history_grievance_time", "grievance_id", "created_at"),)

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievances.id", ondelete="CASCADE"), nullable=False
    )
    from_status: Mapped[GrievanceStatus | None] = mapped_column(
        Enum(GrievanceStatus, name="grievance_status_enum", native_enum=False)
    )
    to_status: Mapped[GrievanceStatus] = mapped_column(
        Enum(GrievanceStatus, name="grievance_status_enum", native_enum=False), nullable=False
    )
    actor_type: Mapped[ActorType] = mapped_column(
        Enum(ActorType, name="actor_type_enum", native_enum=False), nullable=False
    )
    actor_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    reason_code: Mapped[str | None] = mapped_column(String(80))
    reason_text: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class Assignment(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """At most ONE active PRIMARY assignee per grievance (partial unique index)."""

    __tablename__ = "assignments"
    __table_args__ = (
        Index(
            "uq_primary_active_assignment",
            "grievance_id",
            unique=True,
            postgresql_where=text("active = true AND assignment_type = 'PRIMARY'"),
            sqlite_where=text("active = 1 AND assignment_type = 'PRIMARY'"),
        ),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    department_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False
    )
    assignee_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    assigned_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    assignment_type: Mapped[AssignmentType] = mapped_column(
        Enum(AssignmentType, name="assignment_type_enum", native_enum=False),
        nullable=False,
        default=AssignmentType.PRIMARY,
    )
    reason: Mapped[str | None] = mapped_column(Text)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)


class SlaInstance(Base, UUIDPrimaryKeyMixin):
    """Official SLA snapshot — clarifications never pause/reset/extend SLA."""

    __tablename__ = "sla_instances"
    __table_args__ = (
        Index(
            "ix_active_sla_due",
            "resolution_due_at",
            postgresql_where=text("state = 'ACTIVE'"),
            sqlite_where=text("state = 'ACTIVE'"),
        ),
    )

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    policy_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("sla_policies.id", ondelete="RESTRICT"), nullable=False
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    response_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    resolution_due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    state: Mapped[SlaState] = mapped_column(
        Enum(SlaState, name="sla_state_enum", native_enum=False),
        nullable=False,
        default=SlaState.ACTIVE,
    )
    breached_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    calculated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class ResolutionRecord(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "resolution_records"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    submitted_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    resolution_summary: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    verified_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    decision: Mapped[str] = mapped_column(String(40), nullable=False, default="PROPOSED")


class InternalNote(Base, UUIDPrimaryKeyMixin):
    """Strictly staff-only notes — NEVER exposed to citizens or public tracking."""

    __tablename__ = "internal_notes"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    author_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class CitizenFeedback(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "citizen_feedback"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    submitted_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class CitizenDispute(Base, UUIDPrimaryKeyMixin):
    """Feature-flagged APP_PROFILE=hackfusion_demo ONLY (v5.4 disables in production)."""

    __tablename__ = "citizen_disputes"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    raised_by_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    reason_text: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[DisputeStatus] = mapped_column(
        Enum(DisputeStatus, name="dispute_status_enum", native_enum=False),
        nullable=False,
        default=DisputeStatus.OPEN,
    )
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
