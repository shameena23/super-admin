from typing import Literal

from fastapi import APIRouter, HTTPException, Query

from .permissions_router import router as permissions_router
from .schemas import (
    BulkEndpointCreate,
    BulkEndpointStatusUpdate,
    EndpointCreate,
    EndpointStatusUpdate,
)
from .service import (
    EndpointNotFoundError,
    InvalidStatusTransitionError,
    bulk_change_endpoint_status,
    change_endpoint_status,
    get_application_endpoint_summary,
    list_endpoints,
    register_bulk_endpoints,
    register_endpoint,
)

router = APIRouter(
    prefix="/api/endpoints",
    tags=["API Endpoints"],
)
router.include_router(permissions_router)


@router.post("/", status_code=201)
def create(endpoint: EndpointCreate):
    try:
        return register_endpoint(endpoint)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/{application_id}")
def get_endpoints(
    application_id: str,
    status: Literal[
        "pending",
        "approved",
        "rejected",
        "disabled",
    ] | None = Query(default=None),
):
    try:
        return list_endpoints(application_id, status)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/bulk")
def create_bulk(payload: BulkEndpointCreate):
    return register_bulk_endpoints(payload)


@router.patch("/bulk/status")
def bulk_change_status(payload: BulkEndpointStatusUpdate):
    return bulk_change_endpoint_status(payload)


@router.patch("/{endpoint_id}/status")
def change_status(
    endpoint_id: str,
    payload: EndpointStatusUpdate,
):
    try:
        return change_endpoint_status(endpoint_id, payload)
    except EndpointNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except InvalidStatusTransitionError as e:
        raise HTTPException(status_code=409, detail=str(e))


@router.get("/{application_id}/summary")
def get_summary(application_id: str):
    try:
        return get_application_endpoint_summary(application_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
