from fastapi import APIRouter, Depends, HTTPException, Query

from app.modules.api_credentials.schemas import CredentialConfiguration
from app.modules.api_credentials.service import (
    configure_credentials,
    remove_credential,
    retrieve_all_credentials,
)
from app.modules.api_endpoints.repository import get_endpoint_by_id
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
from app.modules.api_import.schemas import OpenAPIImport
from app.modules.api_import.service import import_openapi
from app.modules.applications.repository import get_application_by_id
from app.modules.unified_discovery.schemas import UnifiedDiscoveryRequest
from app.modules.unified_discovery.service import discover_apis

from ...core.security import require_customer
from .company_sync import sync_approved_operations_to_company
from .schemas import (
    CreateCompanyRequest,
    CustomerLoginRequest,
    PlanUpdateRequest,
    PortalDiscoverRequest,
    PortalOpenAPIImportRequest,
    ProfileUpdateRequest,
)
from .service import (
    change_customer_plan,
    create_customer_company,
    get_portal_status,
    login_customer,
    update_customer_profile,
)

router = APIRouter(prefix="/api/portal", tags=["Customer Portal"])


def _resolve_owned_app(claims: dict, app_id: str | None, require_approved: bool = True) -> dict:
    target_id = app_id or claims.get("app_id")
    if not target_id:
        raise HTTPException(status_code=400, detail="Application ID is required")
    app_data = get_application_by_id(target_id)
    if not app_data:
        raise HTTPException(status_code=404, detail="Application not found")
    if app_data.get("owner_id") != claims["sub"] and claims.get("app_id") != target_id:
        raise HTTPException(status_code=403, detail="Not authorized for this company")
    if app_data.get("plan_paused") is True:
        raise HTTPException(
            status_code=403,
            detail="This company is paused under your current plan. Upgrade to unlock.",
        )
    if require_approved and app_data.get("approved") is not True:
        raise HTTPException(status_code=403, detail="Application is waiting for SuperAdmin approval")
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


@router.post("/companies", status_code=201)
def portal_create_company(payload: CreateCompanyRequest, claims: dict = Depends(require_customer)):
    try:
        return create_customer_company(claims["sub"], payload)
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/profile")
def portal_update_profile(payload: ProfileUpdateRequest, claims: dict = Depends(require_customer)):
    try:
        return update_customer_profile(claims["sub"], payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/plan")
def portal_change_plan(payload: PlanUpdateRequest, claims: dict = Depends(require_customer)):
    try:
        return change_customer_plan(claims["sub"], payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/discover")
def portal_discover(
    payload: PortalDiscoverRequest,
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _resolve_owned_app(claims, app_id)
    try:
        return discover_apis(
            UnifiedDiscoveryRequest(
                backend_url=app_data["base_url"],
                integration_key=payload.integration_key,
                swagger_auth=payload.swagger_auth,
            )
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/import-openapi")
def portal_import_openapi(
    payload: PortalOpenAPIImportRequest,
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _resolve_owned_app(claims, app_id)
    try:
        return import_openapi(OpenAPIImport(application_id=app_data["id"], specification=payload.specification))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/endpoints")
def portal_endpoints(app_id: str | None = Query(default=None), claims: dict = Depends(require_customer)):
    app_data = _resolve_owned_app(claims, app_id)
    return list_endpoints(app_data["id"])


def _auto_sync_company(app_data: dict, customer: dict | None = None) -> None:
    approved = list_endpoints(app_data["id"], status="approved")
    sync_approved_operations_to_company(app_data, approved, customer)


@router.post("/endpoints/approve-all-get")
def portal_approve_all_get(app_id: str | None = Query(default=None), claims: dict = Depends(require_customer)):
    app_data = _resolve_owned_app(claims, app_id)
    portal = get_portal_status(claims["sub"])
    plan = portal["plan"]
    max_ep = plan.get("max_endpoints")
    endpoints = list_endpoints(app_data["id"], status="pending")
    get_ids = [ep["id"] for ep in endpoints if ep["method"] == "GET"]

    if max_ep is not None:
        approved_count = len(list_endpoints(app_data["id"], status="approved"))
        remaining = max(0, max_ep - approved_count)
        if remaining == 0:
            raise HTTPException(
                status_code=403,
                detail=f"{plan['name']} allows up to {max_ep} active endpoints. Upgrade to Pro for unlimited.",
            )
        get_ids = get_ids[:remaining]

    if not get_ids:
        return {"message": "No pending GET endpoints", "successful_count": 0}
    result = bulk_change_endpoint_status(
        BulkEndpointStatusUpdate(
            application_id=app_data["id"],
            endpoint_ids=get_ids,
            status="approved",
            reason="Bulk-approved GET endpoints by Company Admin",
        )
    )
    _auto_sync_company(app_data, portal["customer"])
    return result


@router.patch("/endpoints/{endpoint_id}/status")
def portal_set_endpoint_status(
    endpoint_id: str,
    payload: EndpointStatusUpdate,
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _resolve_owned_app(claims, app_id)
    ep = get_endpoint_by_id(endpoint_id)
    if not ep or ep["application_id"] != app_data["id"]:
        raise HTTPException(status_code=404, detail="Endpoint not found")

    portal = get_portal_status(claims["sub"])
    if payload.status == "approved" and ep.get("status") != "approved":
        plan = portal["plan"]
        max_ep = plan.get("max_endpoints")
        if max_ep is not None:
            approved_count = len(list_endpoints(app_data["id"], status="approved"))
            if approved_count >= max_ep:
                raise HTTPException(
                    status_code=403,
                    detail=f"{plan['name']} allows up to {max_ep} active endpoints. Upgrade to Pro for unlimited.",
                )

    result = change_endpoint_status(endpoint_id, payload)
    _auto_sync_company(app_data, portal["customer"])
    return result


@router.patch("/endpoints/{endpoint_id}/write-permission")
def portal_set_write_permission(
    endpoint_id: str,
    payload: EndpointWritePermissionUpdate,
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _resolve_owned_app(claims, app_id)
    ep = get_endpoint_by_id(endpoint_id)
    if not ep or ep["application_id"] != app_data["id"]:
        raise HTTPException(status_code=404, detail="Endpoint not found")
    return change_write_permission(endpoint_id, payload)


@router.get("/credentials")
def portal_list_credentials(app_id: str | None = Query(default=None), claims: dict = Depends(require_customer)):
    app_data = _resolve_owned_app(claims, app_id)
    return retrieve_all_credentials(app_data["id"])


@router.put("/credentials")
def portal_save_credentials(
    payload: CredentialConfiguration,
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _resolve_owned_app(claims, app_id)
    try:
        return configure_credentials(app_data["id"], payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/credentials/{credential_id}")
def portal_delete_credential(
    credential_id: str,
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _resolve_owned_app(claims, app_id)
    try:
        return remove_credential(app_data["id"], credential_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
