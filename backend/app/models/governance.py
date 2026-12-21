import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin, utcnow
from app.db.enums import ActorType, AnnouncementScope

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class AuditEvent(Base, UUIDPrimaryKeyMixin):
    """Append-only immutable audit log — NEVER store passwords, OTPs, or secrets."""

    __tablename__ = "audit_events"
    __table_args__ = (
        Index("ix_audit_entity_time", "entity_type", "entity_id", "occurred_at"),
        Index("ix_audit_actor_time", "actor_type", "actor_id", "occurred_at"),
    )

    actor_type: Mapped[ActorType] = mapped_column(
        Enum(ActorType, name="actor_type_enum", native_enum=False), nullable=False
    )
    actor_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(100), nullable=False)
    before_json: Mapped[dict | None] = mapped_column(JSON_VARIANT)
    after_json: Mapped[dict | None] = mapped_column(JSON_VARIANT)
    reason: Mapped[str | None] = mapped_column(Text)
    correlation_id: Mapped[str | None] = mapped_column(String(128), index=True)
    outcome: Mapped[str] = mapped_column(String(40), nullable=False, default="SUCCESS")
    source_ip_hash: Mapped[str | None] = mapped_column(String(128))
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class SecurityEvent(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "security_events"

    user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    event_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="INFO")
    metadata_safe_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    correlation_id: Mapped[str | None] = mapped_column(String(128))
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class DataAccessEvent(Base, UUIDPrimaryKeyMixin):
    """Dedicated sensitive-data access log (broad Officer visibility safeguard, v8.8 §30.4)."""

    __tablename__ = "data_access_events"

    actor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    subject_type: Mapped[str] = mapped_column(String(60), nullable=False)
    subject_id: Mapped[str] = mapped_column(String(100), nullable=False)
    access_type: Mapped[str] = mapped_column(String(60), nullable=False)
    purpose_code: Mapped[str] = mapped_column(String(80), nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class ReportJob(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "report_jobs"

    requested_by: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    report_type: Mapped[str] = mapped_column(String(80), nullable=False)
    filters_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    scope_snapshot: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="PENDING")
    file_key: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RetentionJob(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "retention_jobs"

    entity_type: Mapped[str] = mapped_column(String(80), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(100), nullable=False)
    rule_version: Mapped[str] = mapped_column(String(40), nullable=False)
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    outcome: Mapped[str] = mapped_column(String(40), nullable=False, default="PENDING")
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class IdempotencyKey(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "idempotency_keys"

    key: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    endpoint: Mapped[str] = mapped_column(String(160), nullable=False)
    request_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    response_status: Mapped[int] = mapped_column(Integer, nullable=False)
    response_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class PortalAsset(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Configurable brand/emblem/banner asset registry (APR-048, APR-052)."""

    __tablename__ = "portal_assets"

    asset_key: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
    asset_path: Mapped[str] = mapped_column(String(255), nullable=False)
    alt_text_en: Mapped[str] = mapped_column(String(200), nullable=False)
    alt_text_hi: Mapped[str | None] = mapped_column(String(200))
    alt_text_mr: Mapped[str | None] = mapped_column(String(200))
    authorised_for_prod: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class PortalLeadership(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Configurable PM of India & CM of Maharashtra leadership cards (APR-048, APR-052)."""

    __tablename__ = "portal_leadership"

    slot_key: Mapped[str] = mapped_column(String(60), nullable=False, unique=True)
    office_en: Mapped[str] = mapped_column(String(160), nullable=False)
    office_hi: Mapped[str | None] = mapped_column(String(160))
    office_mr: Mapped[str | None] = mapped_column(String(160))
    leader_name: Mapped[str] = mapped_column(String(160), nullable=False)
    organization_en: Mapped[str] = mapped_column(String(160), nullable=False)
    portrait_asset_path: Mapped[str] = mapped_column(String(255), nullable=False)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    authorised_for_prod: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class PortalAnnouncement(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Self-service scrolling ticker (writable ONLY by state_admin & developer_main_admin)."""

    __tablename__ = "portal_announcements"

    badge_label_en: Mapped[str] = mapped_column(
        String(60), nullable=False, default="Latest Updates"
    )
    badge_label_hi: Mapped[str] = mapped_column(String(60), nullable=False, default="ताज़ा अपडेट")
    badge_label_mr: Mapped[str] = mapped_column(String(60), nullable=False, default="ताज्या घडामोडी")
    message_en: Mapped[str] = mapped_column(Text, nullable=False)
    message_hi: Mapped[str | None] = mapped_column(Text)
    message_mr: Mapped[str | None] = mapped_column(Text)
    link_url: Mapped[str | None] = mapped_column(String(500))
    scope: Mapped[AnnouncementScope] = mapped_column(
        Enum(AnnouncementScope, name="announcement_scope_enum", native_enum=False),
        nullable=False,
        default=AnnouncementScope.PORTAL_WIDE,
    )
    state_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="SET NULL")
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    is_pinned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    starts_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
