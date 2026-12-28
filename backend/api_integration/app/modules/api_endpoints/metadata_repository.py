from datetime import datetime, timezone

from sqlalchemy import select

from app.core.database import get_session
from app.core.models import ApiEndpoint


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

        data = data.copy()

        if existing.authentication_manually_configured:
            data["authentication_type"] = existing.authentication_type

        metadata_fields = [
            "name",
            "description",
            "authentication_type",
            "path_parameters",
            "query_parameters",
            "request_schema",
            "response_schema",
        ]

        changed = False
        for field in metadata_fields:
            if getattr(existing, field) != data.get(field):
                setattr(existing, field, data.get(field))
                changed = True

        if not changed:
            return {
                "action": "unchanged",
                "endpoint_id": existing.id,
            }

        now = datetime.now(timezone.utc)
        existing.updated_at = now
        existing.approved = False
        existing.status = "pending"
        existing.status_reason = "API metadata changed"
        existing.status_updated_at = now

        existing.write_enabled = False
        existing.write_permission_reason = (
            "Revoked due to API metadata changes"
        )
        existing.write_permission_updated_at = now

        existing.bodyless_allowed = False
        existing.bodyless_permission_reason = (
            "Revoked due to API metadata changes"
        )
        existing.bodyless_permission_updated_at = now

        session.flush()

        return {
            "action": "updated",
            "endpoint_id": existing.id,
        }

