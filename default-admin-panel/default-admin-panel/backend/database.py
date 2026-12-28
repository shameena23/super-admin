"""Database connection (SQLAlchemy). SQLite by default."""
import ssl
from fastapi import HTTPException, Request
from sqlalchemy import create_engine, event, inspect, select, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from .config import DATABASE_URL

# check_same_thread is only needed for SQLite. Cloud MySQL (TiDB) only accepts encrypted (TLS) connections.
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
else:
    engine = create_engine(DATABASE_URL, connect_args={"ssl": ssl.create_default_context()},
                           pool_pre_ping=True, pool_recycle=300)     # reconnect if the cloud closed an idle connection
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
    if "boxes_saved" not in {c["name"] for c in inspect(engine).get_columns("panel_layouts")}:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE panel_layouts ADD COLUMN boxes_saved BOOLEAN"))
    keep_saved_boxes(models.PanelLayout.__table__)


def keep_saved_boxes(layouts):
    """Rows from before boxes_saved existed (it is NULL there). Hidden boxes were clearly chosen by the shop.
    A row with no hidden box but some hidden sidebar items is taken as a sidebar-only save, so it gets the defaults.
    A row with nothing hidden at all is kept as "show every box"."""
    with engine.begin() as conn:
        for row in conn.execute(select(layouts).where(layouts.c.boxes_saved.is_(None))).all():
            saved = bool(row.hidden_boxes) or not row.hidden_sidebar
            conn.execute(layouts.update().where(layouts.c.id == row.id).values(boxes_saved=saved))