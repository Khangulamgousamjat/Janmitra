from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


def build_engine(database_url: str | None = None) -> Engine:
    """Create a SQLAlchemy 2.x engine from replaceable DATABASE_URL (PostgreSQL + pgvector)."""
    url = database_url or get_settings().database_url
    if not url:
        raise RuntimeError(
            "DATABASE_URL is not configured. Set DATABASE_URL in backend/.env "
            "(Supabase PostgreSQL or local PostgreSQL + pgvector)."
        )
    is_sqlite = url.startswith("sqlite")
    connect_args = {"check_same_thread": False} if is_sqlite else {}
    engine_kwargs: dict[str, object] = {
        "pool_pre_ping": True,
        "future": True,
        "connect_args": connect_args,
    }
    if not is_sqlite:
        # Keep warm Postgres connections ready and recycle before idle SSL drops
        engine_kwargs.update(
            {
                "pool_size": 5,
                "max_overflow": 10,
                "pool_recycle": 300,
                "pool_timeout": 15,
            }
        )
    return create_engine(url, **engine_kwargs)


@lru_cache
def get_session_factory() -> sessionmaker[Session]:
    engine = build_engine()
    return sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    factory = get_session_factory()
    db = factory()
    try:
        yield db
    finally:
        db.close()
