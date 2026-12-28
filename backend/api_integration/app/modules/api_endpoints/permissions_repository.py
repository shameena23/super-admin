from datetime import datetime, timezone

from sqlalchemy import update

from app.core.database import get_session
from app.core.models import ApiEndpoint


def update_endpoint_authentication(
    endpoint_id: str,
    authentication_type: str,
) -> dict | None:
    now = datetime.now(timezone.utc)

    with get_session() as session:
        endpoint = session.get(ApiEndpoint, endpoint_id)
        if endpoint is None:
            return None

        if endpoint.authentication_type != authentication_type:
            endpoint.authentication_type = authentication_type
            endpoint.authentication_manually_configured = True
            endpoint.approved = False
            endpoint.status = "pending"
            endpoint.status_reason = "Authentication configuration changed"
            endpoint.status_updated_at = now
            endpoint.updated_at = now

            endpoint.write_enabled = False
            endpoint.write_permission_reason = (
                "Revoked due to authentication changes"
            )
            endpoint.write_permission_updated_at = now

            endpoint.bodyless_allowed = False
            endpoint.bodyless_permission_reason = (
                "Revoked due to authentication changes"
            )
            endpoint.bodyless_permission_updated_at = now
        else:
            endpoint.authentication_manually_configured = True
            endpoint.updated_at = now

        session.flush()
        return endpoint.to_dict()


def update_write_permission(
    endpoint_id: str,
    write_enabled: bool,
    reason: str,
) -> dict | None:
    now = datetime.now(timezone.utc)

    with get_session() as session:
        stmt = update(ApiEndpoint).where(
            ApiEndpoint.id == endpoint_id,
            ApiEndpoint.method.in_(["POST", "PUT", "PATCH", "DELETE"]),
        )
        if write_enabled:
            stmt = stmt.where(
                ApiEndpoint.approved.is_(True),
                ApiEndpoint.status == "approved",
            )

        values: dict = {
            "write_enabled": write_enabled,
            "write_permission_reason": reason,
            "write_permission_updated_at": now,
            "updated_at": now,
        }
        if not write_enabled:
            values["bodyless_allowed"] = False
            values["bodyless_permission_reason"] = "Write permission revoked"
            values["bodyless_permission_updated_at"] = now

        result = session.execute(stmt.values(**values))
        if result.rowcount == 0:
            return None

        endpoint = session.get(ApiEndpoint, endpoint_id)
        return endpoint.to_dict() if endpoint else None


def update_bodyless_permission(
    endpoint_id: str,
    bodyless_allowed: bool,
    reason: str,
) -> dict | None:
    now = datetime.now(timezone.utc)

    with get_session() as session:
        endpoint = session.get(ApiEndpoint, endpoint_id)
        if endpoint is None:
            return None
        if endpoint.method not in ("POST", "PUT", "PATCH", "DELETE"):
            return None

        if bodyless_allowed:
            if (
                not endpoint.approved
                or endpoint.status != "approved"
                or not endpoint.write_enabled
            ):
                return None
            if (endpoint.request_schema or {}).get("required") is True:
                return None

        endpoint.bodyless_allowed = bodyless_allowed
        endpoint.bodyless_permission_reason = reason
        endpoint.bodyless_permission_updated_at = now
        endpoint.updated_at = now

        session.flush()
        return endpoint.to_dict()
