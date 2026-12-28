from app.core.config import ALLOWED_BACKEND_URLS
from app.core.credentials import build_auth_headers
from app.core.exceptions import ConnectorError

from .param_resolver import resolve_path, validate_query_parameters
from .repository import get_application, get_endpoint
from .validators import validate_request_body


def prepare_execution_request(
    endpoint_id: str,
    query_parameters: dict | None = None,
    path_parameters: dict | None = None,
    request_body: dict | None = None,
    allow_write: bool = False,
) -> dict:
    endpoint = get_endpoint(endpoint_id)
    if not endpoint:
        raise ConnectorError(
            message="Endpoint not found",
            error_code="ENDPOINT_NOT_FOUND",
            status_code=404,
        )

    if endpoint.get("approved") is not True or endpoint.get("status") != "approved":
        raise ConnectorError(
            message="API endpoint is not approved",
            error_code="ENDPOINT_NOT_APPROVED",
            status_code=403,
        )

    method = endpoint["method"]
    if method not in ("GET", "POST", "PUT", "PATCH", "DELETE"):
        raise ConnectorError(
            message="Unsupported HTTP method",
            error_code="UNSUPPORTED_METHOD",
            status_code=400,
        )

    if method != "GET" and not allow_write:
        raise ConnectorError(
            message="Write operations require POST execution",
            error_code="WRITE_EXECUTION_NOT_ALLOWED",
            status_code=405,
        )

    if method == "GET" and request_body is not None:
        raise ValueError("GET requests cannot contain a request body")

    if method in ("POST", "PUT", "PATCH", "DELETE"):
        if endpoint.get("write_enabled") is not True:
            raise ConnectorError(
                message="Write permission is not enabled",
                error_code="WRITE_NOT_ALLOWED",
                status_code=403,
            )
        validate_request_body(
            request_body=request_body,
            request_schema=endpoint.get("request_schema", {}),
            bodyless_allowed=endpoint.get("bodyless_allowed") is True,
        )

    application = get_application(endpoint["application_id"])
    if not application:
        raise ConnectorError(
            message="Application not found",
            error_code="APPLICATION_NOT_FOUND",
            status_code=404,
        )
    if application.get("approved") is not True:
        raise ConnectorError(
            message="Application is not approved",
            error_code="APPLICATION_NOT_APPROVED",
            status_code=403,
        )
    if application.get("plan_paused") is True:
        raise ConnectorError(
            message="Application is paused due to subscription plan limits",
            error_code="APPLICATION_PAUSED_BY_PLAN",
            status_code=403,
        )

    base_url = application["base_url"].rstrip("/")
    if base_url not in ALLOWED_BACKEND_URLS:
        raise ConnectorError(
            message="Backend URL is not allowed",
            error_code="BACKEND_NOT_ALLOWED",
            status_code=403,
        )

    safe_query = query_parameters or {}
    validate_query_parameters(endpoint, safe_query)
    resolved_path = resolve_path(endpoint, path_parameters or {})

    try:
        headers = build_auth_headers(
            application_id=endpoint["application_id"],
            authentication_type=endpoint["authentication_type"],
        )
    except ValueError:
        raise ConnectorError(
            message="Customer API authentication is not configured correctly",
            error_code="AUTHENTICATION_CONFIGURATION_ERROR",
            status_code=400,
        ) from None

    return {
        "endpoint": endpoint,
        "method": method,
        "url": base_url + resolved_path,
        "headers": headers,
        "query_parameters": safe_query,
        "request_body": request_body,
    }
