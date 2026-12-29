import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_openapi_and_postman_import(client, admin_headers):
    app_res = client.post(
        "/api/applications/",
        json={
            "name": "ImportApp",
            "base_url": "http://localhost:8001",
            "integration_method": "openapi",
            "openapi_url": "http://localhost:8001/openapi.json",
        },
        headers=admin_headers,
    )
    app_id = app_res.json()["id"]

    openapi_spec = {
        "openapi": "3.0.3",
        "info": {"title": "Sample", "version": "1.0.0"},
        "paths": {
            "/api/users/{id}": {
                "get": {
                    "summary": "Get User",
                    "parameters": [
                        {
                            "name": "id",
                            "in": "path",
                            "required": True,
                            "schema": {"type": "integer"},
                        }
                    ],
                    "responses": {"200": {"description": "OK"}},
                }
            }
        },
    }

    oa_res = client.post(
        "/api/import/openapi",
        json={"application_id": app_id, "specification": openapi_spec},
        headers=admin_headers,
    )
    assert oa_res.status_code == 200
    assert oa_res.json()["registered_count"] == 1

    postman_col = {
        "item": [
            {
                "name": "Orders",
                "item": [
                    {
                        "name": "Get Order",
                        "request": {
                            "method": "GET",
                            "url": "{{base_url}}/api/orders/:order_id",
                        },
                    }
                ],
            }
        ]
    }
    pm_res = client.post(
        "/api/import/postman",
        json={"application_id": app_id, "collection": postman_col},
        headers=admin_headers,
    )
    assert pm_res.status_code == 200
    assert pm_res.json()["registered_count"] == 1
    assert pm_res.json()["registered"][0]["path"] == "/api/orders/{order_id}"


def test_python_sdk_fastapi_adapter_sanitizes_metadata():
    SuperAdmin = pytest.importorskip("superadmin_sdk").SuperAdmin
    customer_app = FastAPI(title="Demo Customer Service")

    @customer_app.get("/api/items")
    def list_items():
        return []

    SuperAdmin.connect(customer_app, integration_key="sdk-secret-key")
    sdk_client = TestClient(customer_app)

    unauth = sdk_client.get("/superadmin/catalogue")
    assert unauth.status_code == 401

    auth = sdk_client.get(
        "/superadmin/catalogue",
        headers={"X-SuperAdmin-Key": "sdk-secret-key"},
    )
    assert auth.status_code == 200
    data = auth.json()
    assert data["framework"] == "fastapi"
    assert "/api/items" in data["specification"]["paths"]
    assert "/superadmin/catalogue" not in data["specification"]["paths"]

