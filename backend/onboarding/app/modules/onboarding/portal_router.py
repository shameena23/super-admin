from fastapi import APIRouter, Depends, HTTPException

from app.modules.api_credentials.schemas import CredentialConfiguration
from app.modules.api_credentials.service import configure_credentials
from app.modules.api_endpoints.schemas import (
    BulkEndpointStatusUpdate,
    EndpointStatusUpdate,
    EndpointWritePermissionUpdate,
)
from app.modules.api_endpoints.service import (
    bulk_change_endpoint_status,
    change_endpoint_status,
    change_write_permission,
    list_endpoints,
)
from app.modules.api_endpoints.repository import get_endpoint_by_id
from app.modules.applications.repository import get_application_by_id
from app.modules.unified_discovery.schemas import UnifiedDiscoveryRequest
from app.modules.unified_discovery.service import discover_apis

from ...core.security import require_customer
from .schemas import CustomerLoginRequest, PortalDiscoverRequest
from .service import get_portal_status, login_customer

router = APIRouter(prefix="/api/portal", tags=["Customer Portal"])


def _require_approved_app(application_id: str) -> dict:
    app_data = get_application_by_id(application_id)
    if not app_data:
        raise HTTPException(status_code=404, detail="Application not found")
    if app_data.get("approved") is not True:
        raise HTTPException(
            status_code=403,
            detail="Application is waiting for SuperAdmin approval",
        )
    return app_data


@router.post("/login")
def customer_login(payload: CustomerLoginRequest):
    try:
        return login_customer(payload)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.get("/me")
def portal_me(claims: dict = Depends(require_customer)):
    try:
        return get_portal_status(claims["sub"])
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/discover")
def portal_discover(
    payload: PortalDiscoverRequest,
    claims: dict = Depends(require_customer),
):
    app_data = _require_approved_app(claims["app_id"])
    try:
        return discover_apis(
            UnifiedDiscoveryRequest(
                backend_url=app_data["base_url"],
                integration_key=payload.integration_key,
            )
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/endpoints")
def portal_endpoints(claims: dict = Depends(require_customer)):
    _require_approved_app(claims["app_id"])
    return list_endpoints(claims["app_id"])


@router.post("/endpoints/approve-all-get")
def portal_approve_all_get(claims: dict = Depends(require_customer)):
    app_id = claims["app_id"]
    _require_approved_app(app_id)
    endpoints = list_endpoints(app_id, status="pending")
    get_ids = [ep["id"] for ep in endpoints if ep["method"] == "GET"]
    if not get_ids:
        return {"message": "No pending GET endpoints", "successful_count": 0}
    return bulk_change_endpoint_status(
        BulkEndpointStatusUpdate(
            application_id=app_id,
            endpoint_ids=get_ids,
            status="approved",
            reason="Bulk-approved GET endpoints by Company Admin",
        )
    )


@router.patch("/endpoints/{endpoint_id}/status")
def portal_set_endpoint_status(
    endpoint_id: str,
    payload: EndpointStatusUpdate,
    claims: dict = Depends(require_customer),
):
    _require_approved_app(claims["app_id"])
    ep = get_endpoint_by_id(endpoint_id)
    if not ep or ep["application_id"] != claims["app_id"]:
        raise HTTPException(status_code=404, detail="Endpoint not found")
    try:
        return change_endpoint_status(endpoint_id, payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/endpoints/{endpoint_id}/write-permission")
def portal_set_write_permission(
    endpoint_id: str,
    payload: EndpointWritePermissionUpdate,
    claims: dict = Depends(require_customer),
):
    _require_approved_app(claims["app_id"])
    ep = get_endpoint_by_id(endpoint_id)
    if not ep or ep["application_id"] != claims["app_id"]:
        raise HTTPException(status_code=404, detail="Endpoint not found")
    try:
        return change_write_permission(endpoint_id, payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.put("/credentials")
def portal_save_credentials(
    payload: CredentialConfiguration,
    claims: dict = Depends(require_customer),
):
    _require_approved_app(claims["app_id"])
    try:
        return configure_credentials(claims["app_id"], payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
