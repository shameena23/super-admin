from datetime import datetime, timezone

from sqlalchemy import update

from app.core.database import get_session
from app.core.models import ApiEndpoint


def update_endpoint_status(
    endpoint_id: str,
    status: str,
    reason: str,
    expected_status: str,
) -> dict | None:
    now = datetime.now(timezone.utc)

    values: dict = {
        "status": status,
        "approved": status == "approved",
        "status_reason": reason,
        "status_updated_at": now,
        "updated_at": now,
    }

    if status == "approved":
        values["approved_at"] = now
    else:
        values["write_enabled"] = False
        values["write_permission_reason"] = (
            f"Revoked because API status changed to {status}"
        )
        values["write_permission_updated_at"] = now
        values["bodyless_allowed"] = False
        values["bodyless_permission_reason"] = (
            f"Revoked because API status changed to {status}"
        )
        values["bodyless_permission_updated_at"] = now

    with get_session() as session:
        stmt = (
            update(ApiEndpoint)
            .where(
                ApiEndpoint.id == endpoint_id,
                ApiEndpoint.status == expected_status,
            )
            .values(**values)
        )
        result = session.execute(stmt)
        if result.rowcount == 0:
            return None

        endpoint = session.get(ApiEndpoint, endpoint_id)
        return endpoint.to_dict() if endpoint else None

