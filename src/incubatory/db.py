from collections.abc import Generator
import os

from sqlalchemy import create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from incubatory.config import DEFAULT_DB_PATH


Base = declarative_base()


def build_database_url() -> str:
    db_path = os.getenv("INCUBATORY_DB_PATH", str(DEFAULT_DB_PATH))
    return f"sqlite:///{db_path}"


engine = create_engine(build_database_url(), connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def get_db() -> Generator[Session, None, None]:
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
