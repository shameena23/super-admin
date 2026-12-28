"""Database connection (SQLAlchemy). SQLite by default."""
from fastapi import HTTPException, Request
from sqlalchemy import create_engine, event, inspect, select, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from .config import DATABASE_URL

# check_same_thread is only needed for SQLite
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
if DATABASE_URL.startswith("sqlite"):
    @event.listens_for(engine, "connect")
    def _foreign_keys_on(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")      # SQLite ignores foreign keys unless asked

SessionLocal = sessionmaker(bind=engine, autoflush=False)


class Base(DeclarativeBase):
    pass


def get_db(request: Request):
    """One database session per request."""
    db = SessionLocal()
    try:
        key = request.headers.get("X-Shop-Key")           # sent by a shop's website; admins are set from their login
        if key:
            from .models import Shop
            shop_id = db.scalar(select(Shop.id).where(Shop.api_key == key, Shop.status == "active"))
            if not shop_id:
                raise HTTPException(401, "Unknown shop key.")
            db.info["shop_id"] = shop_id
        yield db
    finally:
        db.close()


def init_db():
    from . import models
    insp = inspect(engine)
    if insp.has_table("users") and "shop_id" not in {c["name"] for c in insp.get_columns("users")}:
        raise RuntimeError("This database is from the single-shop version. Rename it and start again.")
    Base.metadata.create_all(engine)
    # create_all never changes a table that already exists, so add newer columns here. Existing rows are kept.
    if "theme_color" not in {c["name"] for c in inspect(engine).get_columns("store_settings")}:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE store_settings ADD COLUMN theme_color VARCHAR(10) NOT NULL DEFAULT 'blue'"))