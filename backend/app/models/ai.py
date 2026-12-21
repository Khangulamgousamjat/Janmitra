import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, UUIDPrimaryKeyMixin, utcnow
from app.db.enums import ReviewState

JSON_VARIANT = JSON().with_variant(JSONB(), "postgresql")


class AiRun(Base, UUIDPrimaryKeyMixin):
    """One 8-node LangGraph execution run (never stores hidden chain-of-thought)."""

    __tablename__ = "ai_runs"

    grievance_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievances.id", ondelete="SET NULL"), index=True
    )
    trigger_type: Mapped[str] = mapped_column(String(60), nullable=False)
    workflow_version: Mapped[str] = mapped_column(String(40), nullable=False, default="v1")
    provider: Mapped[str] = mapped_column(String(60), nullable=False)
    model: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="PENDING")
    trace_id: Mapped[str | None] = mapped_column(String(160), index=True)
    input_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    output_schema_version: Mapped[str] = mapped_column(String(40), nullable=False, default="v1")
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, index=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AiAgentStep(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "ai_agent_steps"

    ai_run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("ai_runs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    step_name: Mapped[str] = mapped_column(String(80), nullable=False)
    agent_name: Mapped[str] = mapped_column(String(80), nullable=False)
    sequence_no: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    input_ref: Mapped[str | None] = mapped_column(String(160))
    output_json: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False, default=dict)
    confidence: Mapped[float | None] = mapped_column(Float)
    retry_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_code: Mapped[str | None] = mapped_column(String(80))
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AiRecommendation(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "ai_recommendations"

    ai_run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("ai_runs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    grievance_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("grievances.id", ondelete="SET NULL"), index=True
    )
    recommendation_type: Mapped[str] = mapped_column(String(60), nullable=False)
    proposed_value: Mapped[dict] = mapped_column(JSON_VARIANT, nullable=False)
    confidence: Mapped[float | None] = mapped_column(Float)
    rationale_summary: Mapped[str] = mapped_column(Text, nullable=False)
    policy_rule_ref: Mapped[str | None] = mapped_column(String(120))
    review_state: Mapped[ReviewState] = mapped_column(
        Enum(ReviewState, name="review_state_enum", native_enum=False),
        nullable=False,
        default=ReviewState.NOT_REQUIRED,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class RagRetrieval(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "rag_retrievals"

    ai_run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("ai_runs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    source_record_id: Mapped[str] = mapped_column(String(100), nullable=False)
    source_dataset: Mapped[str] = mapped_column(String(80), nullable=False)
    rank: Mapped[int] = mapped_column(Integer, nullable=False)
    similarity_score: Mapped[float] = mapped_column(Float, nullable=False)
    evidence_summary: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class AiActionExecution(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "ai_action_executions"

    ai_run_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("ai_runs.id", ondelete="CASCADE"), nullable=False, index=True
    )
    action_type: Mapped[str] = mapped_column(String(80), nullable=False)
    target_type: Mapped[str] = mapped_column(String(80), nullable=False)
    target_id: Mapped[str] = mapped_column(String(100), nullable=False)
    request_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    outcome: Mapped[str] = mapped_column(String(60), nullable=False)
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False, unique=True)
    error_code: Mapped[str | None] = mapped_column(String(80))
    executed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class HistoricalCaseEmbedding(Base, UUIDPrimaryKeyMixin):
    """Derived RAG embedding metadata (pgvector column added once model dimension is locked)."""

    __tablename__ = "historical_case_embeddings"
    __table_args__ = (
        UniqueConstraint(
            "source_dataset",
            "source_record_id",
            "embedding_version",
            "chunk_index",
            name="embedding_source_version_chunk",
        ),
    )

    source_record_id: Mapped[str] = mapped_column(String(100), nullable=False)
    source_dataset: Mapped[str] = mapped_column(String(80), nullable=False)
    text_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    embedding_model: Mapped[str] = mapped_column(String(120), nullable=False)
    embedding_version: Mapped[str] = mapped_column(String(80), nullable=False)
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Exact pgvector vector(<approved_dimension>) DDL is added in Phase 8 once model is selected.
    embedding_json: Mapped[list | None] = mapped_column(JSON_VARIANT)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class IncidentGroup(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "incident_groups"

    incident_reference: Mapped[str] = mapped_column(String(40), nullable=False, unique=True)
    title: Mapped[str] = mapped_column(String(240), nullable=False)
    jurisdiction_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("jurisdictions.id", ondelete="SET NULL")
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="OPEN")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class IncidentGrievanceLink(Base, UUIDPrimaryKeyMixin):
    """Links related grievances — NEVER deletes or merges individual Grievance IDs."""

    __tablename__ = "incident_grievance_links"
    __table_args__ = (
        UniqueConstraint("incident_group_id", "grievance_id", name="incident_grievance_pair"),
    )

    incident_group_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("incident_groups.id", ondelete="CASCADE"), nullable=False
    )
    grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    linked_by: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL")
    )
    link_reason: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    linked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class DuplicateCandidate(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "duplicate_candidates"
    __table_args__ = (
        UniqueConstraint("source_grievance_id", "candidate_grievance_id", name="duplicate_pair"),
    )

    source_grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    candidate_grievance_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("grievances.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    ai_run_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("ai_runs.id", ondelete="SET NULL")
    )
    semantic_score: Mapped[float] = mapped_column(Float, nullable=False)
    temporal_score: Mapped[float] = mapped_column(Float, nullable=False)
    geo_score: Mapped[float] = mapped_column(Float, nullable=False)
    combined_score: Mapped[float] = mapped_column(Float, nullable=False)
    recommendation: Mapped[str] = mapped_column(String(80), nullable=False)
    review_state: Mapped[ReviewState] = mapped_column(
        Enum(ReviewState, name="review_state_enum", native_enum=False),
        nullable=False,
        default=ReviewState.PENDING,
    )
