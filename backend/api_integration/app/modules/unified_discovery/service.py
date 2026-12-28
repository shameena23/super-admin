import httpx

from app.core.config import ALLOWED_BACKEND_URLS
from app.modules.applications.repository import get_application_by_base_url

from app.modules.api_import.schemas import (
    AutoDiscoverRequest,
    OpenAPIImport
)

from app.modules.api_import.auto_discover import auto_discover_apis
from app.modules.api_import.service import import_openapi

from .schemas import UnifiedDiscoveryRequest


def discover_apis(payload: UnifiedDiscoveryRequest):

    backend_url = str(payload.backend_url).rstrip("/")

    if backend_url not in ALLOWED_BACKEND_URLS:
        raise ValueError("Backend URL is not allowed")

    application = get_application_by_base_url(backend_url)

    if not application:
        raise ValueError("Application is not registered")

    if application.get("approved") is not True:
        raise ValueError("Application is not approved")

    application_id = str(application["id"])

    # Method 1: SDK Discovery

    if payload.integration_key is not None:

        catalogue_url = backend_url + "/superadmin/catalogue"

        try:
            with httpx.Client(
                timeout=10.0,
                follow_redirects=False,
                trust_env=False
            ) as client:

                response = client.get(
                    catalogue_url,
                    headers={
                        "X-SuperAdmin-Key":
                        payload.integration_key.get_secret_value()
                    }
                )

            if response.status_code in (401, 403):
                raise ValueError("SDK authentication failed")

            if response.status_code == 200:

                if len(response.content) > 5 * 1024 * 1024:
                    raise ValueError("SDK catalogue is too large")

                try:
                    catalogue = response.json()
                except ValueError:
                    raise ValueError("Invalid SDK catalogue JSON")

                if not isinstance(catalogue, dict):
                    raise ValueError("Invalid SDK catalogue")

                specification = catalogue.get("specification")

                if not isinstance(specification, dict):
                    raise ValueError("Invalid SDK specification")

                result = import_openapi(
                    OpenAPIImport(
                        application_id=application_id,
                        specification=specification
                    )
                )

                return {
                    **result,
                    "status": "success",
                    "discovery_method": "sdk",
                    "framework": catalogue.get("framework"),
                    "sdk_version": catalogue.get("sdk_version"),
                    "application_id": application_id,
                    "backend_url": backend_url
                }

            if response.status_code != 404:
                raise ValueError(
                    f"SDK returned status {response.status_code}"
                )

        except httpx.TimeoutException:
            raise ValueError("SDK connection timed out")

        except httpx.RequestError:
            raise ValueError("Unable to connect to SDK")

    # Method 2: OpenAPI Discovery

    result = auto_discover_apis(
        AutoDiscoverRequest(
            application_id=application_id,
            swagger_auth=payload.swagger_auth,
        )
    )

    if result.get("status") == "success":
        return {
            **result,
            "discovery_method": "openapi",
            "application_id": application_id,
            "backend_url": backend_url
        }

    return {
        "status": "not_found",
        "application_id": application_id,
        "backend_url": backend_url,
        "checked_urls": result.get("checked_urls", []),
        "message": "No API catalogue found",
        "alternative_methods": [
            "sdk",
            "openapi_import",
            "postman_import",
            "manual_registration"
        ]
    }