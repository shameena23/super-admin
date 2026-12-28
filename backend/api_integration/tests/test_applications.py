def test_health_database(client):
    res = client.get("/health/database")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "connected"
    assert body["dialect"] == "sqlite"


def test_application_create_duplicate_and_list(client, admin_headers):
    payload = {
        "name": "Foodora",
        "description": "Demo app",
        "base_url": "http://localhost:8001",
        "integration_method": "manual",
    }

    res = client.post("/api/applications/", json=payload, headers=admin_headers)
    assert res.status_code == 201
    created = res.json()
    assert "id" in created
    assert created["name"] == "Foodora"
    assert created["approved"] is False

    dup = client.post("/api/applications/", json=payload, headers=admin_headers)
    assert dup.status_code == 400
    assert "already registered" in dup.json()["detail"].lower()

    listing = client.get("/api/applications/", headers=admin_headers)
    assert listing.status_code == 200
    assert len(listing.json()) == 1


def test_application_get_update_approve_and_delete(client, admin_headers):
    create_res = client.post(
        "/api/applications/",
        json={
            "name": "ShopApp",
            "description": "Initial",
            "base_url": "http://localhost:8001",
            "integration_method": "manual",
        },
        headers=admin_headers,
    )
    assert create_res.status_code == 201
    app_id = create_res.json()["id"]

    get_res = client.get(f"/api/applications/{app_id}", headers=admin_headers)
    assert get_res.status_code == 200
    assert get_res.json()["name"] == "ShopApp"

    patch_res = client.patch(
        f"/api/applications/{app_id}",
        json={"description": "Updated description"},
        headers=admin_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["description"] == "Updated description"

    approve_res = client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "approved"},
        headers=admin_headers,
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["application"]["approved"] is True

    del_res = client.delete(
        f"/api/applications/{app_id}", headers=admin_headers
    )
    assert del_res.status_code == 200

    missing = client.get(f"/api/applications/{app_id}", headers=admin_headers)
    assert missing.status_code == 404

