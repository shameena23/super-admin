import json
import math

import pytest

from app.modules.api_connector import http_executor
from app.modules.api_connector.validators import (
    validate_parameter_type,
    validate_request_body,
)


class _FakeStreamResponse:
    def __init__(self, status_code: int, chunks: list[bytes]):
        self.status_code = status_code
        self._chunks = chunks

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc, tb):
        return False

    def raise_for_status(self):
        if self.status_code >= 400:
            raise AssertionError(f"Unexpected status {self.status_code}")

    def iter_bytes(self, chunk_size: int = 65536):
        yield from self._chunks


def _make_fake_httpx_client(chunks: list[bytes], status_code: int = 200):
    class _FakeHttpxClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def stream(self, method: str, url: str, **kwargs):
            return _FakeStreamResponse(status_code=status_code, chunks=chunks)

    return _FakeHttpxClient


def test_connector_chunked_json_empty_204_and_dot_path(
    client, admin_headers, monkeypatch
):
    app_res = client.post(
        "/api/applications/",
        json={
            "name": "ConnectorApp",
            "base_url": "http://localhost:8001",
            "integration_method": "manual",
        },
        headers=admin_headers,
    )
    app_id = app_res.json()["id"]

    ep_res = client.post(
        "/api/endpoints/",
        json={
            "application_id": app_id,
            "name": "Get Versioned Status",
            "method": "GET",
            "path": "/api/v1.0/status",
            "authentication_type": "none",
        },
        headers=admin_headers,
    )
    ep_id = ep_res.json()["id"]

    client.patch(
        f"/api/endpoints/{ep_id}/status",
        json={"status": "approved", "reason": "ok"},
        headers=admin_headers,
    )

    blocked = client.get(
        f"/api/connector/execute/{ep_id}", headers=admin_headers
    )
    assert blocked.status_code == 403
    assert blocked.json()["detail"]["error_code"] == "APPLICATION_NOT_APPROVED"

    client.patch(
        f"/api/applications/{app_id}/status",
        json={"status": "approved"},
        headers=admin_headers,
    )

    payload_bytes = json.dumps({"ok": True, "items": [1, 2, 3]}).encode("utf-8")
    mid = len(payload_bytes) // 2
    monkeypatch.setattr(
        http_executor.httpx,
        "Client",
        _make_fake_httpx_client([payload_bytes[:mid], payload_bytes[mid:]]),
    )

    res = client.get(f"/api/connector/execute/{ep_id}", headers=admin_headers)
    assert res.status_code == 200
    assert res.json()["data"] == {"ok": True, "items": [1, 2, 3]}

    monkeypatch.setattr(
        http_executor.httpx,
        "Client",
        _make_fake_httpx_client([], status_code=204),
    )
    res_204 = client.get(
        f"/api/connector/execute/{ep_id}", headers=admin_headers
    )
    assert res_204.status_code == 200
    assert res_204.json()["status_code"] == 204
    assert res_204.json()["data"] is None

    logs = client.get(f"/api/audit-logs/{app_id}", headers=admin_headers)
    assert logs.status_code == 200
    assert logs.json()["total"] == 2


def test_validators_reject_bool_as_int_and_nan():
    with pytest.raises(ValueError):
        validate_parameter_type("limit", True, "integer")

    with pytest.raises(ValueError):
        validate_parameter_type("price", math.nan, "number")

    validate_request_body(
        request_body={"name": "Widget"},
        request_schema={
            "content_type": "application/json",
            "required": True,
            "schema": {
                "type": "object",
                "properties": {"name": {"type": "string"}},
                "required": ["name"],
            },
        },
    )

