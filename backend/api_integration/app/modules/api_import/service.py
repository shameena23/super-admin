import json

import yaml

from app.modules.api_endpoints.repository import application_exists
from app.modules.api_endpoints.schemas import (
    BulkEndpointCreate,
    EndpointCreate,
)
from app.modules.api_endpoints.service import sync_bulk_endpoints
from app.core.config import MAX_API_RESPONSE_SIZE

from .metadata import (
    extract_authentication,
    extract_parameters,
    extract_request_schema,
    extract_response_schema,
    resolve_references,
    sanitize_schema,
)
from .schemas import OpenAPIImport


def is_supported_specification(specification: dict) -> bool:
    if not isinstance(specification, dict):
        return False

    openapi_version = str(specification.get("openapi", ""))
    swagger_version = str(specification.get("swagger", ""))

    return openapi_version.startswith("3.") or swagger_version == "2.0"


def parse_documentation_bytes(content: bytes):
    if len(content) > MAX_API_RESPONSE_SIZE:
        return None

    try:
        specification = json.loads(content)
    except (ValueError, UnicodeError):
        try:
            specification = yaml.safe_load(content.decode("utf-8"))
        except (yaml.YAMLError, UnicodeError):
            return None

    if not isinstance(specification, dict):
        return None

    return specification


def import_openapi(payload: OpenAPIImport):
    if not application_exists(payload.application_id):
        raise ValueError("Application not found")

    specification = payload.specification

    if not is_supported_specification(specification):
        raise ValueError("Only Swagger 2.0 and OpenAPI 3.x are supported")

    paths = specification.get("paths")
    if not isinstance(paths, dict) or not paths:
        raise ValueError("No API paths found")

    endpoints = []
    supported_methods = {"get", "post", "put", "patch", "delete"}

    for path, operations in paths.items():
        if not isinstance(operations, dict):
            continue

        resolved_operations = resolve_references(operations, specification)

        for method, details in operations.items():
            if method.lower() not in supported_methods:
                continue
            if not isinstance(details, dict):
                continue

            resolved_details = resolve_references(details, specification)
            path_parameters, query_parameters = extract_parameters(
                resolved_operations,
                resolved_details,
            )
            request_schema = extract_request_schema(resolved_details)
            response_schema = extract_response_schema(resolved_details)

            if "schema" in request_schema:
                request_schema["schema"] = sanitize_schema(
                    request_schema["schema"]
                )

            for response in response_schema.values():
                if "schema" in response:
                    response["schema"] = sanitize_schema(response["schema"])

            authentication_type = extract_authentication(
                specification,
                resolved_details,
            )

            endpoints.append(
                EndpointCreate(
                    application_id=payload.application_id,
                    name=(
                        details.get("summary")
                        or details.get("operationId")
                        or f"{method.upper()} {path}"
                    )[:100],
                    description=details.get("description") or "",
                    method=method.upper(),
                    path=path,
                    path_parameters=path_parameters,
                    query_parameters=query_parameters,
                    request_schema=request_schema,
                    response_schema=response_schema,
                    authentication_type=authentication_type,
                )
            )

    if not endpoints:
        raise ValueError("No supported API endpoints found")

    return sync_bulk_endpoints(BulkEndpointCreate(endpoints=endpoints))