import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[2]
CUSTOMER_DIR = BACKEND_DIR / "api_integration"
if str(CUSTOMER_DIR) not in sys.path:
    sys.path.insert(0, str(CUSTOMER_DIR))

os.environ.setdefault("SUPERADMIN_ADMIN_KEY", "test-admin-key")
os.environ.setdefault("ALLOWED_BACKEND_URLS", "http://localhost:8001")

from app.core import database  # noqa: E402
from app.core.models import Base  # noqa: E402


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

    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))
    import dev_api_integration as combined_main  # noqa: E402

    Base.metadata.create_all(bind=test_engine)
    yield combined_main.app
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()


def test_onboarding_waiting_approval_and_portal_setup(isolated_sql_db):
    client = TestClient(isolated_sql_db)
    admin_headers = {"X-Admin-Key": os.environ["SUPERADMIN_ADMIN_KEY"]}

    # 1. Customer registers -> starts in pending (24h waiting)
    reg = client.post(
        "/api/onboarding/register",
        json={
            "full_name": "Acme Owner",
            "email": "owner@acme.com",
            "password": "password123",
            "name": "Acme App",
            "base_url": "http://localhost:8001",
            "integration_method": "manual",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["token"]
    app_id = reg.json()["application"]["id"]
    assert reg.json()["portal_state"] == "pending"

    cust_headers = {"Authorization": f"Bearer {token}"}

    # 2. Portal /me shows 24h pending, and /portal/endpoints is blocked
    me = client.get("/api/portal/me", headers=cust_headers)
    assert me.status_code == 200
    assert me.json()["portal_state"] == "pending"
    assert client.get("/api/portal/endpoints", headers=cust_headers).status_code == 403

    # 3. SuperAdmin approves application
    appr = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "approved"},
        headers=admin_headers,
    )
    assert appr.status_code == 200

    # 4. Customer can now save encrypted credentials and bulk-approve GETs
    cred = client.put(
        "/api/portal/credentials",
        json={
            "authentication_type": "api_key",
            "header_name": "X-API-Key",
            "secret": "acme-live-key-7788",
        },
        headers=cust_headers,
    )
    assert cred.status_code == 200
    assert cred.json()["configuration"]["secret_mask"].endswith("7788")

    # 4b. Multiple named keys (list & delete)
    cred2 = client.put(
        "/api/portal/credentials",
        json={
            "name": "Orders Bearer",
            "authentication_type": "bearer",
            "header_name": "Authorization",
            "secret": "orders-bearer-5544",
        },
        headers=cust_headers,
    )
    assert cred2.status_code == 200
    listed = client.get("/api/portal/credentials", headers=cust_headers)
    assert listed.status_code == 200
    assert len(listed.json()) == 2
    del_res = client.delete(
        f"/api/portal/credentials/{cred2.json()['configuration']['id']}",
        headers=cust_headers,
    )
    assert del_res.status_code == 200

    # 5. Workspace operations & sync-company
    sync_res = client.post("/api/portal/sync-company", headers=cust_headers)
    assert sync_res.status_code == 200
    assert sync_res.json()["company_id"] == app_id

    ws_res = client.get("/api/portal/workspace/operations", headers=cust_headers)
    assert ws_res.status_code == 200
    assert ws_res.json()["application"]["id"] == app_id

    # 6. Portal OpenAPI JSON upload fallback
    oa_res = client.post(
        "/api/portal/import-openapi",
        json={
            "specification": {
                "openapi": "3.0.3",
                "info": {"title": "Acme", "version": "1.0.0"},
                "paths": {
                    "/api/orders": {
                        "get": {"summary": "List Orders", "responses": {"200": {"description": "OK"}}}
                    }
                },
            }
        },
        headers=cust_headers,
    )
    assert oa_res.status_code == 200
    assert oa_res.json()["registered_count"] == 1
