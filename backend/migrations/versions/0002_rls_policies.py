"""Apply PostgreSQL Row-Level Security (RLS) default-deny policies (SEC-05).

Revision ID: 0002_rls_policies
Revises: 0001_initial_schema
Create Date: 2026-12-21
"""

from collections.abc import Sequence
from pathlib import Path

from alembic import op

revision: str = "0002_rls_policies"
down_revision: str | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "postgresql":
        return
    sql_path = Path(__file__).resolve().parents[1] / "sql" / "0002_rls_policies.sql"
    op.execute(sql_path.read_text(encoding="utf-8"))


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name != "postgresql":
        return
    for table in (
        "users",
        "guest_contacts",
        "grievances",
        "grievance_locations",
        "internal_notes",
        "evidence_files",
        "sessions",
        "email_otp_challenges",
        "audit_events",
        "data_access_events",
        "portal_announcements",
    ):
        op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")
