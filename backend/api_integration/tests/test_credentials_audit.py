def test_credentials_and_permission_revocation(
    client, admin_headers, monkeypatch
):
    app_res = client.post(
        "/api/applications/",
        json={
            "name": "BillingApp",
            "base_url": "http://localhost:8001",
            "integration_method": "manual",
        },
        headers=admin_headers,
    )
    app_id = app_res.json()["id"]

    env_var = f"CUSTOMER_API_{app_id.upper()}_KEY"
    monkeypatch.setenv(env_var, "secret-token-123")

    ep_res = client.post(
        "/api/endpoints/",
        json={
            "application_id": app_id,
            "name": "Get Invoices",
            "method": "GET",
            "path": "/api/invoices",
            "authentication_type": "api_key",
        },
        headers=admin_headers,
    )
    ep_id = ep_res.json()["id"]

    client.patch(
        f"/api/endpoints/{ep_id}/status",
        json={"status": "approved", "reason": "Approved"},
        headers=admin_headers,
    )

    cred_res = client.put(
        f"/api/credentials/{app_id}",
        json={
            "authentication_type": "api_key",
            "header_name": "X-API-Key",
            "environment_variable": env_var,
        },
        headers=admin_headers,
    )
    assert cred_res.status_code == 200
    body = cred_res.json()
    assert body["credentials_changed"] is True
    assert body["revoked_endpoints"] == 1

    get_cred = client.get(f"/api/credentials/{app_id}", headers=admin_headers)
    assert get_cred.status_code == 200
    assert get_cred.json()["environment_variable"] == env_var


def test_encrypted_secret_credentials_never_expose_plaintext(
    client, admin_headers
):
    from app.core.credentials import build_auth_headers

    app_res = client.post(
        "/api/applications/",
        json={
            "name": "EncryptedApp",
            "base_url": "http://localhost:8001",
            "integration_method": "manual",
        },
        headers=admin_headers,
    )
    app_id = app_res.json()["id"]

    cred_res = client.put(
        f"/api/credentials/{app_id}",
        json={
            "authentication_type": "bearer",
            "header_name": "Authorization",
            "secret": "super-secret-bearer-token-9988",
        },
        headers=admin_headers,
    )
    assert cred_res.status_code == 200
    cfg = cred_res.json()["configuration"]
    assert cfg["has_encrypted_secret"] is True
    assert cfg["secret_mask"].endswith("9988")
    assert "super-secret-bearer-token-9988" not in str(cfg)

    headers = build_auth_headers(app_id, "bearer")
    assert headers == {"Authorization": "Bearer super-secret-bearer-token-9988"}


def test_audit_logs_record_and_query(client, admin_headers):
    from app.modules.audit_logs.service import record_api_execution

    app_res = client.post(
        "/api/applications/",
        json={
            "name": "AuditApp",
            "base_url": "http://localhost:8001",
            "integration_method": "manual",
        },
        headers=admin_headers,
    )
    app_id = app_res.json()["id"]

    record_api_execution(
        application_id=app_id,
        endpoint_id="ep123",
        method="GET",
        success=True,
        duration_ms=12.345,
        status_code=200,
    )
    record_api_execution(
        application_id=app_id,
        endpoint_id="ep123",
        method="POST",
        success=False,
        duration_ms=5.0,
        status_code=500,
        error_code="CUSTOMER_HTTP_ERROR",
    )

    all_logs = client.get(
        f"/api/audit-logs/{app_id}", headers=admin_headers
    )
    assert all_logs.status_code == 200
    assert all_logs.json()["total"] == 2

    failed_logs = client.get(
        f"/api/audit-logs/{app_id}?success=false", headers=admin_headers
    )
    assert failed_logs.status_code == 200
    assert failed_logs.json()["total"] == 1
    assert failed_logs.json()["logs"][0]["error_code"] == "CUSTOMER_HTTP_ERROR"

