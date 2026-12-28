from .auth_metadata import extract_authentication
from .schema_utils import resolve_references, sanitize_schema

__all__ = [
    "extract_authentication",
    "extract_parameters",
    "extract_request_schema",
    "extract_response_schema",
    "resolve_references",
    "sanitize_schema",
]


def extract_parameters(path_details, operation_details):
    path_parameters = {}
    query_parameters = {}

    parameters = (
        path_details.get("parameters", [])
        + operation_details.get("parameters", [])
    )

    for parameter in parameters:
        if not isinstance(parameter, dict):
            continue

        name = parameter.get("name")
        location = parameter.get("in")
        if not name:
            continue

        schema = parameter.get("schema", {})
        metadata = {
            "type": schema.get("type", parameter.get("type", "unknown")),
            "required": parameter.get("required", False),
        }

        if location == "path":
            metadata["required"] = True
            path_parameters[name] = metadata
        elif location == "query":
            query_parameters[name] = metadata

    return path_parameters, query_parameters


def extract_request_schema(operation_details):
    request_body = operation_details.get("requestBody", {})

    if isinstance(request_body, dict):
        content = request_body.get("content", {})
        for content_type, details in content.items():
            schema = details.get("schema", {})
            if schema:
                return {
                    "content_type": content_type,
                    "required": request_body.get("required", False),
                    "schema": schema,
                }

    for parameter in operation_details.get("parameters", []):
        if parameter.get("in") == "body":
            return {
                "content_type": "application/json",
                "required": parameter.get("required", False),
                "schema": parameter.get("schema", {}),
            }

    return {}


def extract_response_schema(operation_details):
    responses = operation_details.get("responses", {})
    response_schemas = {}

    for status_code, details in responses.items():
        if not isinstance(details, dict):
            continue

        status_code = str(status_code)
        if not status_code.startswith("2"):
            continue

        content = details.get("content", {})
        for content_type, content_details in content.items():
            schema = content_details.get("schema", {})
            if schema:
                response_schemas[status_code] = {
                    "content_type": content_type,
                    "schema": schema,
                }
                break

        if "schema" in details:
            response_schemas[status_code] = {
                "content_type": "application/json",
                "schema": details["schema"],
            }

    return response_schemas
