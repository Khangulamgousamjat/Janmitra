import uuid
from datetime import date, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin, utcnow
from app.db.enums import PriorityLevel

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class DatasetImportBatch(Base, UUIDPrimaryKeyMixin):
    """Tracks provenance, checksums, row counts, and quarantined rows for CSV imports."""

    __tablename__ = "dataset_import_batches"

    source_filename: Mapped[str] = mapped_column(String(160), nullable=False)
    dataset_kind: Mapped[str] = mapped_column(String(60), nullable=False)
    sha256_checksum: Mapped[str] = mapped_column(String(64), nullable=False)
    rows_total: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rows_loaded: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rows_quarantined: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    quarantine_details: Mapped[dict | list] = mapped_column(
        JSON_VARIANT, nullable=False, default=list
    )
    schema_version: Mapped[str] = mapped_column(String(20), nullable=False, default="v1")
    imported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class Category(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    """Authoritative category master (CSV source of truth — never override via history)."""

    __tablename__ = "categories"

    source_category_id: Mapped[str] = mapped_column(String(80), nullable=False, unique=True)
    category_name: Mapped[str] = mapped_column(Text, nullable=False)
    subcategory_name: Mapped[str | None] = mapped_column(Text)
    responsible_department_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False
    )
    default_assignee_source: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    source_dataset_version: Mapped[str] = mapped_column(String(64), nullable=False)


class CategoryPolicyVersion(Base, UUIDPrimaryKeyMixin):
    """Immutable effective-dated policy flags sourced from grievance_category_master.csv."""

    __tablename__ = "category_policy_versions"
    __table_args__ = (
        UniqueConstraint("category_id", "policy_version", name="category_policy_version_uq"),
    )

    category_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("categories.id", ondelete="CASCADE"), nullable=False
    )
    policy_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    sla_days: Mapped[int] = mapped_column(Integer, nullable=False)
    sensitive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    identity_hiding: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    default_priority: Mapped[PriorityLevel] = mapped_column(
        Enum(PriorityLevel, name="priority_level_enum", native_enum=False), nullable=False
    )
    auto_resolution_allowed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    policy_note: Mapped[str | None] = mapped_column(Text)
    effective_from: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    effective_to: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)


class SlaPolicy(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "sla_policies"

    category_policy_version_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("category_policy_versions.id", ondelete="CASCADE"),
        nullable=False,
    )
    priority: Mapped[PriorityLevel] = mapped_column(
        Enum(PriorityLevel, name="priority_level_enum", native_enum=False), nullable=False
    )
    response_days: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    resolution_days: Mapped[int] = mapped_column(Integer, nullable=False)
    calendar_type: Mapped[str] = mapped_column(String(40), nullable=False, default="DEMO_CALENDAR")
    effective_from: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    effective_to: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DemoHistoricalGrievance(Base, UUIDPrimaryKeyMixin):
    """800 synthetic historical cases for RAG/similarity evaluation — supporting evidence ONLY."""

    __tablename__ = "demo_historical_grievances"

    source_grievance_id: Mapped[str] = mapped_column(String(60), nullable=False, unique=True)
    complaint_text: Mapped[str] = mapped_column(Text, nullable=False)
    category_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False
    )
    department_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False
    )
    broad_location_taluka: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    broad_location_locality: Mapped[str] = mapped_column(String(160), nullable=False)
    submission_date: Mapped[date] = mapped_column(Date, nullable=False)
    resolution_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(60), nullable=False)
    resolution_text: Mapped[str | None] = mapped_column(Text)
    citizen_feedback: Mapped[str | None] = mapped_column(String(120))
    priority: Mapped[PriorityLevel] = mapped_column(
        Enum(PriorityLevel, name="priority_level_enum", native_enum=False), nullable=False
    )
    sla_days: Mapped[int] = mapped_column(Integer, nullable=False)
    sensitive: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    identity_hiding: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    resolution_actor: Mapped[str] = mapped_column(String(60), nullable=False)
    ai_auto_closed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    data_origin: Mapped[str] = mapped_column(String(40), nullable=False, default="SYNTHETIC_DEMO")
