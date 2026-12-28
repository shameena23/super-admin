import base64
from urllib.parse import urlsplit

import httpx

from app.core.config import ALLOWED_BACKEND_URLS, MAX_API_RESPONSE_SIZE
from app.modules.api_connector.repository import get_application

from .schemas import AutoDiscoverRequest, OpenAPIImport, SwaggerAuth
from .service import (
    import_openapi,
    is_supported_specification,
    parse_documentation_bytes,
)

DOCUMENTATION_PATHS = [
    "/openapi.json",
    "/v3/api-docs",
    "/v2/api-docs",
    "/api/schema/",
    "/api/schema/?format=json",
    "/apispec_1.json",
    "/swagger/v1/swagger.json",
    "/openapi/v1.json",
    "/api-json",
    "/docs/api-docs.json",
    "/swagger/doc.json",
    "/swagger.json",
    "/api-docs",
    "/api-docs.json",
    "/api/openapi.json",
    "/api/swagger.json",
    "/swagger/swagger.json",
    "/openapi.yaml",
    "/openapi.yml",
    "/swagger.yaml",
    "/swagger.yml",
    "/v3/api-docs.yaml",
    "/api/schema/?format=yaml",
]


def _build_swagger_headers(swagger_auth: SwaggerAuth | None) -> dict[str, str]:
    if swagger_auth is None:
        return {}
    secret = swagger_auth.secret.get_secret_value()
    if swagger_auth.auth_type == "bearer":
        return {"Authorization": f"Bearer {secret}"}
    if swagger_auth.auth_type == "basic":
        raw = f"{swagger_auth.username or ''}:{secret}".encode("utf-8")
        return {"Authorization": f"Basic {base64.b64encode(raw).decode('ascii')}"}
    allowed = {"x-api-key", "api-key", "x-auth-token", "authorization"}
    if swagger_auth.header_name.lower() not in allowed:
        raise ValueError("Unsupported Swagger API key header")
    return {swagger_auth.header_name: secret}


def auto_discover_apis(payload: AutoDiscoverRequest):
    application = get_application(payload.application_id)
    if not application:
        raise ValueError("Application not found")
    if application.get("approved") is not True:
        raise ValueError("Application is not approved")

    base_url = application["base_url"].rstrip("/")
    if base_url not in ALLOWED_BACKEND_URLS:
        raise ValueError("Backend URL is not allowed")

    headers = _build_swagger_headers(payload.swagger_auth)
    paths_to_check = list(DOCUMENTATION_PATHS)
    if application.get("openapi_url"):
        parsed_oa = urlsplit(application["openapi_url"])
        custom_path = parsed_oa.path + (f"?{parsed_oa.query}" if parsed_oa.query else "")
        if custom_path and custom_path not in paths_to_check:
            paths_to_check.insert(0, custom_path)

    checked_urls = []
    auth_rejected = False

    with httpx.Client(
        timeout=5.0,
        follow_redirects=False,
        trust_env=False,
    ) as client:
        for path in paths_to_check:
            url = base_url + path
            checked_urls.append(url)
            try:
                with client.stream("GET", url, headers=headers) as response:
                    if response.status_code in (401, 403):
                        auth_rejected = True
                        continue
                    if response.status_code != 200:
                        continue

                    raw_content = bytearray()
                    too_large = False
                    for chunk in response.iter_bytes(chunk_size=65536):
                        if len(raw_content) + len(chunk) > MAX_API_RESPONSE_SIZE:
                            too_large = True
                            break
                        raw_content.extend(chunk)
                    if too_large:
                        continue

                    specification = parse_documentation_bytes(bytes(raw_content))
                    if specification is None:
                        continue
            except (httpx.RequestError, ValueError):
                continue

            if (
                is_supported_specification(specification)
                and isinstance(specification.get("paths"), dict)
                and specification["paths"]
            ):
                result = import_openapi(
                    OpenAPIImport(
                        application_id=payload.application_id,
                        specification=specification,
                    )
                )
                return {
                    "status": "success",
                    "documentation_url": url,
                    **result,
                }

    if auth_rejected:
        raise ValueError("Swagger authentication failed (401/403). Check your Swagger credentials.")

    return {
        "status": "not_found",
        "message": "No supported OpenAPI documentation found",
        "checked_urls": checked_urls,
    }
