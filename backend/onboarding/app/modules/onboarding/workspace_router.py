from fastapi import APIRouter, Depends, HTTPException, Query

from app.core.exceptions import ConnectorError
from app.modules.api_connector.schemas import EndpointExecutionRequest
from app.modules.api_connector.service import execute_endpoint
from app.modules.api_endpoints.repository import get_endpoint_by_id
from app.modules.api_endpoints.service import list_endpoints
from app.modules.applications.repository import get_application_by_id

from ...core.security import require_customer
from .company_sync import sync_approved_operations_to_company
from .service import get_portal_status

router = APIRouter(prefix="/api/portal", tags=["Company Workspace"])


def _require_approved_app(claims: dict, app_id: str | None) -> dict:
    target_id = app_id or claims.get("app_id")
    if not target_id:
        raise HTTPException(status_code=400, detail="Application ID is required")
    app_data = get_application_by_id(target_id)
    if not app_data:
        raise HTTPException(status_code=404, detail="Application not found")
    if app_data.get("owner_id") != claims["sub"] and claims.get("app_id") != target_id:
        raise HTTPException(status_code=403, detail="Not authorized for this company")
    if app_data.get("approved") is not True:
        raise HTTPException(
            status_code=403,
            detail="Application is waiting for SuperAdmin approval",
        )
    return app_data


@router.post("/sync-company")
def sync_company_operations(
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _require_approved_app(claims, app_id)
    endpoints = list_endpoints(app_data["id"], status="approved")
    customer = get_portal_status(claims["sub"])["customer"]
    return sync_approved_operations_to_company(app_data, endpoints, customer, create_session=True)


@router.get("/workspace/operations")
def get_workspace_operations(
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _require_approved_app(claims, app_id)
    endpoints = list_endpoints(app_data["id"], status="approved")
    grouped: dict[str, list[dict]] = {}
    for ep in endpoints:
        parts = [
            p for p in ep.get("path", "").split("/")
            if p and p != "api" and not p.startswith("{")
        ]
        resource = parts[0] if parts else "general"
        grouped.setdefault(resource, []).append(ep)
    return {
        "application": app_data,
        "resources": grouped,
    }


@router.post("/workspace/execute/{endpoint_id}")
def execute_workspace_endpoint(
    endpoint_id: str,
    payload: EndpointExecutionRequest,
    app_id: str | None = Query(default=None),
    claims: dict = Depends(require_customer),
):
    app_data = _require_approved_app(claims, app_id)
    ep = get_endpoint_by_id(endpoint_id)
    if not ep or ep["application_id"] != app_data["id"]:
        raise HTTPException(status_code=404, detail="Endpoint not found")

    try:
        return execute_endpoint(
            endpoint_id=endpoint_id,
            query_parameters=payload.query_parameters,
            path_parameters=payload.path_parameters,
            request_body=payload.request_body,
            allow_write=ep["method"] != "GET",
        )
    except ConnectorError as e:
        raise HTTPException(
            status_code=e.status_code,
            detail={"error_code": e.error_code, "message": e.message},
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
