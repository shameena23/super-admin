from .exceptions import EndpointNotFoundError, InvalidStatusTransitionError
from .permissions_service import (
    change_bodyless_permission,
    change_endpoint_authentication,
    change_write_permission,
)
from .repository import (
    application_exists,
    create_endpoint,
    get_endpoint_summary,
    get_endpoints_by_application,
    update_endpoint_metadata,
)
from .schemas import BulkEndpointCreate, EndpointCreate
from .status_service import (
    ALLOWED_STATUS_TRANSITIONS,
    bulk_change_endpoint_status,
    change_endpoint_status,
)

__all__ = [
    "ALLOWED_STATUS_TRANSITIONS",
    "EndpointNotFoundError",
    "InvalidStatusTransitionError",
    "bulk_change_endpoint_status",
    "change_bodyless_permission",
    "change_endpoint_authentication",
    "change_endpoint_status",
    "change_write_permission",
    "get_application_endpoint_summary",
    "list_endpoints",
    "register_bulk_endpoints",
    "register_endpoint",
    "sync_bulk_endpoints",
]


def register_endpoint(endpoint: EndpointCreate):
    if not application_exists(endpoint.application_id):
        raise ValueError("Application not found")

    data = endpoint.model_dump(mode="json")
    return create_endpoint(data)


def list_endpoints(application_id: str, status: str | None = None):
    if not application_exists(application_id):
        raise ValueError("Application not found")

    allowed_statuses = {"pending", "approved", "rejected", "disabled"}
    if status is not None and status not in allowed_statuses:
        raise ValueError("Invalid API status")

    return get_endpoints_by_application(application_id, status)


def register_bulk_endpoints(payload: BulkEndpointCreate):
    registered = []
    skipped = []

    for endpoint in payload.endpoints:
        try:
            result = register_endpoint(endpoint)
            registered.append(result)
        except ValueError as e:
            skipped.append({
                "name": endpoint.name,
                "method": endpoint.method,
                "path": endpoint.path,
                "reason": str(e),
            })

    return {
        "total": len(payload.endpoints),
        "registered_count": len(registered),
        "skipped_count": len(skipped),
        "registered": registered,
        "skipped": skipped,
    }


def sync_bulk_endpoints(payload: BulkEndpointCreate):
    registered = []
    updated = []
    skipped = []

    for endpoint in payload.endpoints:
        try:
            data = endpoint.model_dump(mode="json")
            result = update_endpoint_metadata(data)

            if result is None:
                registered.append(register_endpoint(endpoint))
            elif result["action"] == "updated":
                updated.append({
                    "name": endpoint.name,
                    "method": endpoint.method,
                    "path": endpoint.path,
                    "endpoint_id": result["endpoint_id"],
                })
            else:
                skipped.append({
                    "name": endpoint.name,
                    "method": endpoint.method,
                    "path": endpoint.path,
                    "reason": "Metadata unchanged",
                })
        except ValueError as error:
            skipped.append({
                "name": endpoint.name,
                "method": endpoint.method,
                "path": endpoint.path,
                "reason": str(error),
            })

    return {
        "total": len(payload.endpoints),
        "registered_count": len(registered),
        "updated_count": len(updated),
        "skipped_count": len(skipped),
        "registered": registered,
        "updated": updated,
        "skipped": skipped,
    }


def get_application_endpoint_summary(application_id: str):
    if not application_exists(application_id):
        raise ValueError("Application not found")

    summary = get_endpoint_summary(application_id)
    return {"application_id": application_id, **summary}
