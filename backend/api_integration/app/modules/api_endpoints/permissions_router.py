from fastapi import APIRouter, HTTPException

from .permissions_service import (
    change_bodyless_permission,
    change_endpoint_authentication,
    change_write_permission,
)
from .schemas import (
    EndpointAuthenticationUpdate,
    EndpointBodylessUpdate,
    EndpointWritePermissionUpdate,
)
from .service import EndpointNotFoundError

router = APIRouter()


@router.patch("/{endpoint_id}/authentication")
def change_authentication(
    endpoint_id: str,
    payload: EndpointAuthenticationUpdate,
):
    try:
        return change_endpoint_authentication(endpoint_id, payload)
    except EndpointNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.patch("/{endpoint_id}/write-permission")
def configure_write_permission(
    endpoint_id: str,
    payload: EndpointWritePermissionUpdate,
):
    try:
        return change_write_permission(endpoint_id, payload)
    except EndpointNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/{endpoint_id}/bodyless-permission")
def configure_bodyless_permission(
    endpoint_id: str,
    payload: EndpointBodylessUpdate,
):
    try:
        return change_bodyless_permission(endpoint_id, payload)
    except EndpointNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

