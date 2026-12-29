"""Business rules."""
from datetime import datetime, timezone

from fastapi import HTTPException

from .customization import from_row
from .schemas import ConfigInput, Target
from .versioning import panel_id


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


def list_configs(repo, company_id):
    return [from_row(row) for row in repo.all(company_id)]


def active(repo, company_id, group_id):
    kind = "department" if group_id else "admin"
    row = repo.get(company_id, panel_id(company_id, kind, group_id))
    if not row or not row["is_published"]:
        raise HTTPException(404, "No published panel")
    return from_row(row)


def save(repo, company_id, data: ConfigInput):
    if data.group_id and not repo.group_exists(company_id, data.group_id):
        raise HTTPException(404, "Group not found in this company")
    key = panel_id(company_id, data.panel_type, data.group_id)
    stamp = now()
    repo.upsert({
        "id": key, "company_id": company_id, "panel_type": data.panel_type,
        "group_id": data.group_id, "template": data.template, **data.columns(),
        "is_published": 0, "created_at": stamp, "updated_at": stamp,
    })
    return from_row(repo.get(company_id, key))


def publish(repo, company_id, target: Target):
    key = panel_id(company_id, target.panel_type, target.group_id)
    if not repo.get(company_id, key):
        raise HTTPException(404, "Save the panel before publishing it")
    repo.publish(company_id, key, now())
    return from_row(repo.get(company_id, key))


def delete(repo, company_id, config_id):
    if not repo.delete(company_id, config_id):
        raise HTTPException(404, "Config not found in this company")
