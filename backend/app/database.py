from collections.abc import Generator
from fastapi import HTTPException, status
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import get_settings


class Base(DeclarativeBase):
    pass


_engine = None
_SessionLocal = None


def get_engine():
    """Lazily create and return the SQLAlchemy engine for PostgreSQL."""
    global _engine, _SessionLocal
    if _engine is None:
        settings = get_settings()
        db_url = settings.sqlalchemy_database_url
        if not db_url:
            raise RuntimeError(
                "DATABASE_URL is not configured. Set it in backend/.env or environment variables."
            )
        _engine = create_engine(
            db_url,
            pool_pre_ping=True,
            pool_size=5,
            max_overflow=10,
        )
        _SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=_engine)
    return _engine


def get_session_local():
    if _SessionLocal is None:
        get_engine()
    return _SessionLocal


def init_db() -> None:
    """Create database tables if they do not exist."""
    engine = get_engine()
    Base.metadata.create_all(bind=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a PostgreSQL database session."""
    try:
        SessionLocal = get_session_local()
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
