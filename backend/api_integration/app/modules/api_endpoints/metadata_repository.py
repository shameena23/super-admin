from datetime import datetime, timezone

from sqlalchemy import select

from app.core.database import get_session
from app.core.models import ApiEndpoint, Application


def _apply_metadata_changes(existing: ApiEndpoint, data: dict, now: datetime) -> bool:
    if existing.authentication_manually_configured:
        data["authentication_type"] = existing.authentication_type

    fields = [
        "name",
        "description",
        "authentication_type",
        "path_parameters",
        "query_parameters",
        "request_schema",
        "response_schema",
    ]
    changed = False
    for field in fields:
        if getattr(existing, field) != data.get(field):
            setattr(existing, field, data.get(field))
            changed = True

    if not changed:
        return False

    existing.updated_at = now
    existing.approved = False
    existing.status = "pending"
    existing.status_reason = "API metadata changed"
    existing.status_updated_at = now
    existing.write_enabled = False
    existing.write_permission_reason = "Revoked due to API metadata changes"
    existing.write_permission_updated_at = now
    existing.bodyless_allowed = False
    existing.bodyless_permission_reason = "Revoked due to API metadata changes"
    existing.bodyless_permission_updated_at = now
    return True


def update_endpoint_metadata(data: dict) -> dict | None:
    with get_session() as session:
        stmt = select(ApiEndpoint).where(
            ApiEndpoint.application_id == data["application_id"],
            ApiEndpoint.method == data["method"],
            ApiEndpoint.path == data["path"],
        )
        existing = session.scalar(stmt)
        if not existing:
            return None

        if not _apply_metadata_changes(existing, data.copy(), datetime.now(timezone.utc)):
            return {"action": "unchanged", "endpoint_id": existing.id}

        session.flush()
        return {"action": "updated", "endpoint_id": existing.id}


def sync_endpoints_batch(endpoints_data: list[dict]) -> dict:
    if not endpoints_data:
        return {"registered": [], "updated": [], "skipped": []}

    app_id = endpoints_data[0]["application_id"]
    now = datetime.now(timezone.utc)
    registered, updated, skipped = [], [], []

    with get_session() as session:
        if session.scalar(select(Application.id).where(Application.id == app_id)) is None:
            raise ValueError("Application not found")

        existing_rows = session.scalars(
            select(ApiEndpoint).where(ApiEndpoint.application_id == app_id)
        ).all()
        by_key = {(ep.method, ep.path): ep for ep in existing_rows}

        new_models = []
        for raw in endpoints_data:
            data = raw.copy()
            key = (data["method"], data["path"])
            existing = by_key.get(key)

            if existing is None:
                ep = ApiEndpoint(
                    application_id=app_id,
                    name=data["name"],
                    description=data.get("description", ""),
                    method=data["method"],
                    path=data["path"],
                    authentication_type=data.get("authentication_type", "unknown"),
                    authentication_manually_configured=False,
                    path_parameters=data.get("path_parameters", {}),
                    query_parameters=data.get("query_parameters", {}),
                    request_schema=data.get("request_schema", {}),
                    response_schema=data.get("response_schema", {}),
                    status="pending",
                    approved=False,
                    write_enabled=False,
                    bodyless_allowed=False,
                )
                session.add(ep)
                by_key[key] = ep
                new_models.append(ep)
            elif _apply_metadata_changes(existing, data, now):
                updated.append({
                    "name": data["name"],
                    "method": data["method"],
                    "path": data["path"],
                    "endpoint_id": existing.id,
                })
            else:
                skipped.append({
                    "name": data["name"],
                    "method": data["method"],
                    "path": data["path"],
                    "reason": "Metadata unchanged",
                })

        session.flush()
        registered = [ep.to_dict() for ep in new_models]

    return {"registered": registered, "updated": updated, "skipped": skipped}
