import httpx

from app.core.config import ALLOWED_BACKEND_URLS, MAX_API_RESPONSE_SIZE
from app.modules.api_connector.repository import get_application

from .schemas import AutoDiscoverRequest, OpenAPIImport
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


def auto_discover_apis(payload: AutoDiscoverRequest):
    application = get_application(payload.application_id)

    if not application:
        raise ValueError("Application not found")

    if application.get("approved") is not True:
        raise ValueError("Application is not approved")

    base_url = application["base_url"].rstrip("/")

    if base_url not in ALLOWED_BACKEND_URLS:
        raise ValueError("Backend URL is not allowed")

    checked_urls = []

    with httpx.Client(
        timeout=5.0,
        follow_redirects=False,
        trust_env=False,
    ) as client:
        for path in DOCUMENTATION_PATHS:
            url = base_url + path
            checked_urls.append(url)

            try:
                with client.stream("GET", url) as response:
                    if response.status_code != 200:
                        continue

                    raw_content = bytearray()
                    too_large = False

                    for chunk in response.iter_bytes(chunk_size=65536):
                        if (
                            len(raw_content) + len(chunk)
                            > MAX_API_RESPONSE_SIZE
                        ):
                            too_large = True
                            break
                        raw_content.extend(chunk)

                    if too_large:
                        continue

                    specification = parse_documentation_bytes(
                        bytes(raw_content)
                    )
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

    return {
        "status": "not_found",
        "message": "No supported OpenAPI documentation found",
        "checked_urls": checked_urls,
    }

