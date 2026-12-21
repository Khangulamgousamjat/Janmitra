import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin, utcnow
from app.db.enums import (
    ActorType,
    EvidenceStage,
    FileKind,
    NotificationChannel,
    ProcessingStatus,
    ScanStatus,
)

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class EvidenceFile(Base, UUIDPrimaryKeyMixin):
    """Private evidence files (10 images, 3 videos, 3 PDFs — Guests included per APR-047)."""

    __tablename__ = "evidence_files"

    grievance_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievances.id", ondelete="CASCADE"), index=True
    )
    draft_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievance_drafts.id", ondelete="SET NULL"), index=True
    )
    uploaded_by_type: Mapped[ActorType] = mapped_column(
        Enum(ActorType, name="actor_type_enum", native_enum=False), nullable=False
    )
    uploaded_by_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    evidence_stage: Mapped[EvidenceStage] = mapped_column(
        Enum(EvidenceStage, name="evidence_stage_enum", native_enum=False),
        nullable=False,
        default=EvidenceStage.SUBMISSION,
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_object_key: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    mime_detected: Mapped[str] = mapped_column(String(100), nullable=False)
    file_kind: Mapped[FileKind] = mapped_column(
        Enum(FileKind, name="file_kind_enum", native_enum=False), nullable=False
    )
    size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    scan_status: Mapped[ScanStatus] = mapped_column(
        Enum(ScanStatus, name="scan_status_enum", native_enum=False),
        nullable=False,
        default=ScanStatus.PENDING,
    )
    quarantine_reason: Mapped[str | None] = mapped_column(Text)
    processing_status: Mapped[ProcessingStatus] = mapped_column(
        Enum(ProcessingStatus, name="processing_status_enum", native_enum=False),
        nullable=False,
        default=ProcessingStatus.PENDING,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ClarificationRequest(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Timeline event ONLY — NEVER pauses, resets, or extends SLA."""

    __tablename__ = "clarification_requests"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    requested_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    question: Mapped[str] = mapped_column(Text, nullable=False)
    secure_token_hash: Mapped[str | None] = mapped_column(String(128))
    recipient_channel: Mapped[NotificationChannel] = mapped_column(
        Enum(NotificationChannel, name="channel_type_enum", native_enum=False),
        nullable=False,
        default=NotificationChannel.EMAIL,
    )
    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="OPEN")
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)


class ClarificationResponse(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "clarification_responses"

    request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("clarification_requests.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    respondent_user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    response_text: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(String(10), nullable=False, default="en")
    source_channel: Mapped[str] = mapped_column(String(40), nullable=False, default="WEB")
    attachment_ref: Mapped[str | None] = mapped_column(String(255))
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class Notification(Base, UUIDPrimaryKeyMixin):
    """Transactional outbox — committed atomically with business event."""

    __tablename__ = "notifications"

    user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    guest_contact_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("guest_contacts.id", ondelete="SET NULL")
    )
    grievance_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievances.id", ondelete="SET NULL"), index=True
    )
    event_type: Mapped[str] = mapped_column(String(80), nullable=False)
    channel: Mapped[NotificationChannel] = mapped_column(
        Enum(NotificationChannel, name="channel_type_enum", native_enum=False),
        nullable=False,
        default=NotificationChannel.EMAIL,
    )
    template_version: Mapped[str] = mapped_column(String(40), nullable=False, default="v1")
    payload_safe_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="PENDING")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class NotificationAttempt(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "notification_attempts"

    notification_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("notifications.id", ondelete="CASCADE"), nullable=False
    )
    provider_ref: Mapped[str | None] = mapped_column(String(160))
    attempt_no: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    outcome: Mapped[str] = mapped_column(String(40), nullable=False)
    error_code: Mapped[str | None] = mapped_column(String(80))
    attempted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class WorkOrder(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "work_orders"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    department_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    external_reference: Mapped[str] = mapped_column(String(120), nullable=False)
    mock_mode: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    payload_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="CREATED")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Escalation(Base, UUIDPrimaryKeyMixin):
    """Inaction/SLA escalation — does not itself reassign, alter status, or reset SLA."""

    __tablename__ = "escalations"

    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    escalation_type: Mapped[str] = mapped_column(String(60), nullable=False)
    from_scope: Mapped[str] = mapped_column(String(120), nullable=False)
    to_scope: Mapped[str] = mapped_column(String(120), nullable=False)
    trigger_rule: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="OPEN")
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    notified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
