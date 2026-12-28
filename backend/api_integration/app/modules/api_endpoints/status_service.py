from .exceptions import EndpointNotFoundError, InvalidStatusTransitionError
from .repository import get_endpoint_by_id, update_endpoint_status
from .schemas import BulkEndpointStatusUpdate, EndpointStatusUpdate

ALLOWED_STATUS_TRANSITIONS = {
    "pending": {"approved", "rejected"},
    "approved": {"disabled"},
    "disabled": {"approved"},
    "rejected": {"pending"},
}


def change_endpoint_status(
    endpoint_id: str,
    payload: EndpointStatusUpdate,
):
    existing = get_endpoint_by_id(endpoint_id)

    if existing is None:
        raise EndpointNotFoundError("API endpoint not found")

    current_status = existing.get("status", "pending")
    new_status = payload.status

    if current_status == new_status:
        return {
            "message": "API status is already " + new_status,
            "endpoint": existing,
        }

    allowed = ALLOWED_STATUS_TRANSITIONS.get(current_status, set())

    if new_status not in allowed:
        raise InvalidStatusTransitionError(
            f"Cannot change status from {current_status} to {new_status}"
        )

    endpoint = update_endpoint_status(
        endpoint_id=endpoint_id,
        status=new_status,
        reason=payload.reason,
        expected_status=current_status,
    )

    if endpoint is None:
        if get_endpoint_by_id(endpoint_id) is None:
            raise EndpointNotFoundError("API endpoint not found")

        raise InvalidStatusTransitionError(
            "API status changed during the request. "
            "Please refresh and try again."
        )

    return {
        "message": f"API status changed to {new_status}",
        "endpoint": endpoint,
    }


def bulk_change_endpoint_status(payload: BulkEndpointStatusUpdate):
    successful = []
    failed = []

    endpoint_ids = list(dict.fromkeys(payload.endpoint_ids))

    for endpoint_id in endpoint_ids:
        try:
            existing = get_endpoint_by_id(endpoint_id)

            if existing is None:
                raise ValueError("API endpoint not found")

            if existing["application_id"] != payload.application_id:
                raise ValueError(
                    "Endpoint does not belong to this application"
                )

            result = change_endpoint_status(
                endpoint_id,
                EndpointStatusUpdate(
                    status=payload.status,
                    reason=payload.reason,
                ),
            )

            successful.append({
                "endpoint_id": endpoint_id,
                "name": existing["name"],
                "path": existing["path"],
                "status": result["endpoint"]["status"],
                "message": result["message"],
            })

        except ValueError as e:
            failed.append({
                "endpoint_id": endpoint_id,
                "reason": str(e),
            })

    return {
        "application_id": payload.application_id,
        "total": len(endpoint_ids),
        "successful_count": len(successful),
        "failed_count": len(failed),
        "successful": successful,
        "failed": failed,
    }

