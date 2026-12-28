from .exceptions import EndpointNotFoundError
from .repository import (
    get_endpoint_by_id,
    update_bodyless_permission,
    update_endpoint_authentication,
    update_write_permission,
)
from .schemas import (
    EndpointAuthenticationUpdate,
    EndpointBodylessUpdate,
    EndpointWritePermissionUpdate,
)


def change_endpoint_authentication(
    endpoint_id: str,
    payload: EndpointAuthenticationUpdate,
):
    endpoint = update_endpoint_authentication(
        endpoint_id=endpoint_id,
        authentication_type=payload.authentication_type,
    )

    if endpoint is None:
        raise EndpointNotFoundError("API endpoint not found")

    return {
        "message": "Authentication configuration saved",
        "endpoint": endpoint,
    }


def change_write_permission(
    endpoint_id: str,
    payload: EndpointWritePermissionUpdate,
):
    endpoint = get_endpoint_by_id(endpoint_id)

    if endpoint is None:
        raise EndpointNotFoundError("API endpoint not found")

    if endpoint["method"] not in ("POST", "PUT", "PATCH", "DELETE"):
        raise ValueError(
            "Write permission is only applicable to write operations"
        )

    if payload.write_enabled:
        if (
            endpoint.get("approved") is not True
            or endpoint.get("status") != "approved"
        ):
            raise ValueError(
                "API must be approved before enabling write permission"
            )

        if not payload.reason.strip():
            raise ValueError(
                "A reason is required to enable write permission"
            )

    updated = update_write_permission(
        endpoint_id=endpoint_id,
        write_enabled=payload.write_enabled,
        reason=payload.reason,
    )

    if updated is None:
        raise EndpointNotFoundError("API endpoint not found")

    return {
        "message": "Write permission updated",
        "endpoint": updated,
    }


def change_bodyless_permission(
    endpoint_id: str,
    payload: EndpointBodylessUpdate,
):
    endpoint = get_endpoint_by_id(endpoint_id)

    if not endpoint:
        raise EndpointNotFoundError("Endpoint not found")

    if endpoint["method"] not in ("POST", "PUT", "PATCH", "DELETE"):
        raise ValueError("Bodyless permission applies only to write APIs")

    if payload.bodyless_allowed:
        if (
            endpoint.get("approved") is not True
            or endpoint.get("status") != "approved"
        ):
            raise ValueError("Endpoint must be approved")

        if not payload.reason.strip():
            raise ValueError("A reason is required")

        if endpoint.get("request_schema", {}).get("required"):
            raise ValueError("This API requires a request body")

    updated = update_bodyless_permission(
        endpoint_id=endpoint_id,
        bodyless_allowed=payload.bodyless_allowed,
        reason=payload.reason,
    )

    if updated is None:
        raise ValueError(
            "Unable to update permission. Refresh and try again"
        )

    return {
        "message": "Bodyless permission updated",
        "endpoint": updated,
    }

