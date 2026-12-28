import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

CUSTOMER_DIR = Path(__file__).resolve().parents[1]
SDK_DIR = CUSTOMER_DIR.parent.parent / "sdk" / "python"
for path in (str(CUSTOMER_DIR), str(SDK_DIR)):
    if path not in sys.path:
        sys.path.insert(0, path)

os.environ.setdefault("SUPERADMIN_ADMIN_KEY", "test-admin-key")
os.environ.setdefault("ALLOWED_BACKEND_URLS", "http://localhost:8001")

from app.core import database  # noqa: E402
from app.core.models import Base  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def isolated_sql_db(monkeypatch):
    test_engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestSessionLocal = sessionmaker(
        bind=test_engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )

    monkeypatch.setattr(database, "engine", test_engine)
    monkeypatch.setattr(database, "SessionLocal", TestSessionLocal)
    Base.metadata.create_all(bind=test_engine)

    yield

    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def admin_headers():
    return {"X-Admin-Key": os.environ["SUPERADMIN_ADMIN_KEY"]}

