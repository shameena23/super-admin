import os
import ssl
from contextlib import contextmanager

from dotenv import load_dotenv
from sqlalchemy import URL, create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

load_dotenv()


def get_database_url() -> str | URL:
    url = os.getenv("DATABASE_URL")
    if url:
        return url

    return URL.create(
        drivername="mysql+pymysql",
        username=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", ""),
        host=os.getenv("MYSQL_HOST", "localhost"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        database=os.getenv("MYSQL_DATABASE", "superadmin_customer"),
        query={"charset": "utf8mb4"},
    )


DATABASE_URL = get_database_url()

engine_kwargs: dict = {
    "pool_pre_ping": True,
}

if not str(DATABASE_URL).startswith("sqlite"):
    engine_kwargs["pool_recycle"] = 3600
    ssl_enabled = os.getenv("MYSQL_SSL_ENABLED", "").lower() in ("1", "true", "yes")
    ssl_ca = os.getenv("MYSQL_SSL_CA", "").strip()
    if ssl_enabled or ssl_ca or os.getenv("MYSQL_PORT") == "4000":
        ctx = ssl.create_default_context(cafile=ssl_ca or None)
        engine_kwargs["connect_args"] = {"ssl": ctx}

engine = create_engine(DATABASE_URL, **engine_kwargs)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    from app.core import models  # noqa: F401

    Base.metadata.create_all(bind=engine)


@contextmanager
def get_session() -> Session:
    session = SessionLocal()
    try:
        yield session
        session.commit()
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def check_database_health() -> dict:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {
        "status": "connected",
        "database": engine.url.database,
        "dialect": engine.dialect.name,
    }
