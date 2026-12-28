import json
from datetime import datetime, timezone

from sqlalchemy import inspect, text

from app.core.database import engine, get_session


def build_resource_catalog(endpoints: list[dict]) -> dict[str, list[str]]:
    catalog: dict[str, list[str]] = {}
    for ep in endpoints:
        if ep.get("status") != "approved":
            continue
        parts = [
            p for p in ep.get("path", "").split("/")
            if p and p != "api" and not p.startswith("{")
        ]
        resource = parts[0] if parts else "general"
        op_label = f"{ep['method']} {ep['path']}"
        ops = catalog.setdefault(resource, [])
        if op_label not in ops:
            ops.append(op_label)
    return catalog


def sync_approved_operations_to_company(
    application: dict,
    endpoints: list[dict],
) -> dict:
    catalog = build_resource_catalog(endpoints)
    inspector = inspect(engine)
    synced_to_companies = False

    if inspector.has_table("companies"):
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        payload = json.dumps(catalog)
        with get_session() as session:
            existing = session.execute(
                text("SELECT company_id FROM companies WHERE company_id = :cid"),
                {"cid": application["id"]},
            ).first()
            if existing:
                session.execute(
                    text(
                        "UPDATE companies SET name = :name, "
                        "approved_operations = :ops, updated_at = :now "
                        "WHERE company_id = :cid"
                    ),
                    {
                        "cid": application["id"],
                        "name": application["name"],
                        "ops": payload,
                        "now": now,
                    },
                )
            else:
                session.execute(
                    text(
                        "INSERT INTO companies "
                        "(company_id, created_at, updated_at, name, approved_operations) "
                        "VALUES (:cid, :now, :now, :name, :ops)"
                    ),
                    {
                        "cid": application["id"],
                        "now": now,
                        "name": application["name"],
                        "ops": payload,
                    },
                )
        synced_to_companies = True

    return {
        "company_id": application["id"],
        "synced_to_companies_table": synced_to_companies,
        "resources": catalog,
    }
