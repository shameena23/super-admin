def test_endpoints_lifecycle_summary_and_permissions(client, admin_headers):
    app_res = client.post(
        "/api/applications/",
        json={
            "name": "OrdersApp",
            "base_url": "http://localhost:8001",
            "integration_method": "manual",
        },
        headers=admin_headers,
    )
    app_id = app_res.json()["id"]

    ep_payload = {
        "application_id": app_id,
        "name": "Create Order",
        "method": "POST",
        "path": "/api/orders",
        "authentication_type": "bearer",
    }
    ep_res = client.post(
        "/api/endpoints/", json=ep_payload, headers=admin_headers
    )
    assert ep_res.status_code == 201
    ep_id = ep_res.json()["id"]

    dup_res = client.post(
        "/api/endpoints/", json=ep_payload, headers=admin_headers
    )
    assert dup_res.status_code == 400

    missing_res = client.patch(
        "/api/endpoints/nonexistent/status",
        json={"status": "approved", "reason": "ok"},
        headers=admin_headers,
    )
    assert missing_res.status_code == 404

    approve_res = client.patch(
        f"/api/endpoints/{ep_id}/status",
        json={"status": "approved", "reason": "Reviewed"},
        headers=admin_headers,
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["endpoint"]["approved"] is True

    write_res = client.patch(
        f"/api/endpoints/{ep_id}/write-permission",
        json={"write_enabled": True, "reason": "Allowed for orders"},
        headers=admin_headers,
    )
    assert write_res.status_code == 200
    assert write_res.json()["endpoint"]["write_enabled"] is True

    bodyless_res = client.patch(
        f"/api/endpoints/{ep_id}/bodyless-permission",
        json={"bodyless_allowed": True, "reason": "No body needed"},
        headers=admin_headers,
    )
    assert bodyless_res.status_code == 200
    assert bodyless_res.json()["endpoint"]["bodyless_allowed"] is True

    summary_res = client.get(
        f"/api/endpoints/{app_id}/summary", headers=admin_headers
    )
    assert summary_res.status_code == 200
    assert summary_res.json() == {
        "application_id": app_id,
        "total": 1,
        "approved": 1,
        "pending": 0,
        "rejected": 0,
        "disabled": 0,
        "unknown": 0,
    }

