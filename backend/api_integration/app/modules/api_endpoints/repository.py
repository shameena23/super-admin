from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.core.database import get_session
from app.core.models import ApiEndpoint, Application
from .metadata_repository import sync_endpoints_batch, update_endpoint_metadata
from .permissions_repository import (
    update_bodyless_permission,
    update_endpoint_authentication,
    update_write_permission,
)
from .status_repository import update_endpoint_status

__all__ = [
    "application_exists",
    "create_endpoint",
    "get_endpoint_by_id",
    "get_endpoint_summary",
    "get_endpoints_by_application",
    "sync_endpoints_batch",
    "update_bodyless_permission",
    "update_endpoint_authentication",
    "update_endpoint_metadata",
    "update_endpoint_status",
    "update_write_permission",
]


def create_endpoint(data: dict) -> dict:
    with get_session() as session:
        endpoint = ApiEndpoint(
            application_id=data["application_id"],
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
        session.add(endpoint)
        try:
            session.flush()
        except IntegrityError:
            raise ValueError("This API endpoint is already registered") from None

        return endpoint.to_dict()


def get_endpoints_by_application(
    application_id: str,
    status: str | None = None,
) -> list[dict]:
    with get_session() as session:
        stmt = select(ApiEndpoint).where(
            ApiEndpoint.application_id == application_id
        )
        if status is not None:
            stmt = stmt.where(ApiEndpoint.status == status)

        endpoints = session.scalars(stmt).all()
        return [ep.to_dict() for ep in endpoints]


def application_exists(application_id: str) -> bool:
    if not application_id:
        return False
    with get_session() as session:
        stmt = select(Application.id).where(Application.id == application_id)
        return session.scalar(stmt) is not None


def get_endpoint_by_id(endpoint_id: str) -> dict | None:
    with get_session() as session:
        endpoint = session.get(ApiEndpoint, endpoint_id)
        return endpoint.to_dict() if endpoint else None


def get_endpoint_summary(application_id: str) -> dict:
    with get_session() as session:
        stmt = (
            select(ApiEndpoint.status, func.count(ApiEndpoint.id))
            .where(ApiEndpoint.application_id == application_id)
            .group_by(ApiEndpoint.status)
        )
        results = session.execute(stmt).all()

    summary = {
        "total": 0,
        "approved": 0,
        "pending": 0,
        "rejected": 0,
        "disabled": 0,
        "unknown": 0,
    }

    for status, count in results:
        if status in ("approved", "pending", "rejected", "disabled"):
            summary[status] += count
        else:
            summary["unknown"] += count
        summary["total"] += count

    return summary
