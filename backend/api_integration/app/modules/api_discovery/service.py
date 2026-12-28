import re
import time
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from app.core.config import ALLOWED_BACKEND_URLS
from app.modules.api_connector.repository import get_application
from app.modules.api_endpoints.schemas import EndpointCreate

from .path_utils import normalize_path
from .schemas import NetworkDiscoveryRequest


def discover_network_apis(payload: NetworkDiscoveryRequest):
    application = get_application(payload.application_id)

    if not application:
        raise ValueError("Application not found")

    if application.get("approved") is not True:
        raise ValueError("Application is not approved")

    base_url = application["base_url"].rstrip("/")

    if base_url not in ALLOWED_BACKEND_URLS:
        raise ValueError("Backend URL is not allowed")

    frontend_url = str(payload.frontend_url)
    frontend = urlsplit(frontend_url)

    if frontend.hostname not in {"localhost", "127.0.0.1"}:
        raise ValueError("Only local frontend URLs are supported")

    backend = urlsplit(base_url)
    discovered = {}
    supported_methods = {"GET", "POST", "PUT", "PATCH", "DELETE"}

    def capture_request(request):
        if request.resource_type not in {"fetch", "xhr"}:
            return

        parsed = urlsplit(request.url)

        if (
            parsed.scheme != backend.scheme
            or parsed.hostname != backend.hostname
            or parsed.port != backend.port
        ):
            return

        method = request.method.upper()
        if method not in supported_methods:
            return

        path = normalize_path(parsed.path)
        if not path.startswith("/api/"):
            return
        if not re.fullmatch(r"/[a-zA-Z0-9_/{}-]+", path):
            return
        if "//" in path:
            return

        key = (method, path)
        if key in discovered or len(discovered) >= 500:
            return

        discovered[key] = EndpointCreate(
            application_id=payload.application_id,
            name=f"{method} {path}"[:100],
            description="Discovered through network observation",
            method=method,
            path=path,
        )

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        try:
            context = browser.new_context(accept_downloads=False)
            context.on("request", capture_request)
            page = context.new_page()
            page.goto(
                frontend_url,
                wait_until="domcontentloaded",
                timeout=30000,
            )

            end_time = time.monotonic() + payload.duration_seconds
            while time.monotonic() < end_time:
                if page.is_closed():
                    break
                page.wait_for_timeout(500)
        finally:
            browser.close()

    if not discovered:
        return {
            "status": "not_found",
            "message": "No matching API requests discovered",
            "total": 0,
        }

    return {
        "status": "success",
        "discovered_count": len(discovered),
        "endpoints": [
            endpoint.model_dump(mode="json")
            for endpoint in discovered.values()
        ],
    }
