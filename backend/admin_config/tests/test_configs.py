import pytest
from fastapi.testclient import TestClient

from admin_config.main import app

URL = "/api/admin-config/company-a"


def test_templates(client):
    names = [t["template"] for t in client.get("/api/admin-config/templates").json()]
    assert names == ["modern", "classic", "compact"]


def test_save_keeps_extra_keys_and_one_main_panel(client, body):
    first = client.put(URL, json=body)
    assert first.status_code == 200, first.text
    second = client.put(URL, json={**body, "template": "compact"})
    assert second.json()["id"] == first.json()["id"]
    rows = client.get(URL).json()
    assert len(rows) == 1 and rows[0]["template"] == "compact"
    assert rows[0]["widgets"][0]["title"] == "Orders"


@pytest.mark.parametrize("change", [
    {"template": "fancy"},
    {"panel_type": "department"},
    {"group_id": "group-1"},
    {"branding": {"logo": "x" * 70000}},
    {"sidebar": [{"id": "a", "label": "A"}, {"id": "a", "label": "B"}]},
    {"widgets": [{"id": "w"}]},
])
def test_invalid_input(client, body, change):
    assert client.put(URL, json={**body, **change}).status_code == 422


def test_size_limit_counts_bytes(client, body):
    logo = "\u0ba4" * 30000  # 30k characters, 90k bytes
    assert client.put(URL, json={**body, "branding": {"logo": logo}}).status_code == 422


def test_group_must_belong_to_company(client, body):
    body = {**body, "panel_type": "department", "group_id": "group-b"}
    assert client.put(URL, json=body).status_code == 404
    assert client.put(URL, json={**body, "group_id": "group-1"}).status_code == 200


def test_other_company_is_refused(client, body):
    client.put(URL, json=body)
    other = {"X-Company": "company-b"}
    assert client.get(URL, headers=other).status_code == 403
    assert client.put(URL, json=body, headers=other).status_code == 403
    assert client.get(URL + "/active", headers=other).status_code == 403
    assert client.post(URL + "/publish", json={"panel_type": "admin"}, headers=other).status_code == 403
    assert client.delete(URL + "/x", headers=other).status_code == 403


def test_delete_only_within_company(client, body):
    key = client.put(URL, json=body).json()["id"]
    other = {"X-Company": "company-b"}
    assert client.delete(f"/api/admin-config/company-b/{key}", headers=other).status_code == 404
    assert client.delete(f"{URL}/{key}").status_code == 204
    assert client.get(URL).json() == []


def test_without_sign_in_nothing_is_served():
    anonymous = TestClient(app)  # real auth dependency, no overrides
    for path in ("/api/admin-config/templates", URL, URL + "/active"):
        assert anonymous.get(path).status_code in (401, 503)


def test_foreign_origin_cannot_write(client, body):
    response = client.put(URL, json=body, headers={"Origin": "https://evil.example"})
    assert response.status_code == 403
