import sys
from pathlib import Path

import pytest
from fastapi import Header, HTTPException
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from admin_config import dependencies  # noqa: E402
from admin_config.main import app  # noqa: E402


class FakeRepository:
    """In-memory stand-in. It does not test the SQL."""
    def __init__(self):
        self.rows = {}
        self.groups = {("company-a", "group-1"), ("company-b", "group-b")}

    def all(self, company_id):
        return [dict(r) for r in self.rows.values() if r["company_id"] == company_id]

    def get(self, company_id, config_id):
        row = self.rows.get(config_id)
        return dict(row) if row and row["company_id"] == company_id else None

    def group_exists(self, company_id, group_id):
        return (company_id, group_id) in self.groups

    def upsert(self, row):
        old = self.rows.get(row["id"])
        if old:
            row = {**row, "is_published": old["is_published"], "created_at": old["created_at"]}
        self.rows[row["id"]] = dict(row)

    def publish(self, company_id, config_id, now):
        self.rows[config_id].update(is_published=1, updated_at=now)

    def delete(self, company_id, config_id):
        return int(bool(self.get(company_id, config_id)) and bool(self.rows.pop(config_id)))


def fake_sign_in(x_company: str | None = Header(None)):
    if not x_company:
        raise HTTPException(401, "Administrator login required")
    return x_company


@pytest.fixture
def client():
    repo = FakeRepository()
    app.dependency_overrides[dependencies.signed_in_company] = fake_sign_in
    app.dependency_overrides[dependencies.repository] = lambda: repo
    yield TestClient(app, headers={"X-Company": "company-a"})
    app.dependency_overrides.clear()


@pytest.fixture
def body():
    return {
        "panel_type": "admin", "group_id": None, "template": "modern",
        "branding": {"name": "Foodora"},
        "sidebar": [{"id": "overview", "label": "Overview"},
                    {"id": "sales", "label": "Sales",
                     "children": [{"id": "orders", "label": "Orders"}]}],
        "widgets": [{"id": "w1", "title": "Orders", "data_source": {"endpoint_id": "orders.list"}}],
        "resources": [{"id": "orders", "operations": {"view": "orders.list"}}],
    }
