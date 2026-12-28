import re
from urllib.parse import urlsplit

from app.modules.api_connector.repository import get_application
from app.modules.api_endpoints.schemas import (
    BulkEndpointCreate,
    EndpointCreate,
)
from app.modules.api_endpoints.service import register_bulk_endpoints

from .schemas import PostmanImport


def import_postman(payload: PostmanImport):
    collection = payload.collection
    application = get_application(payload.application_id)

    if not application:
        raise ValueError("Application not found")

    base_url = application["base_url"].rstrip("/")
    backend = urlsplit(base_url)
    endpoints = []
    supported_methods = {"GET", "POST", "PUT", "PATCH", "DELETE"}

    def extract_items(items):
        for item in items:
            if isinstance(item.get("item"), list):
                extract_items(item["item"])
                continue

            request = item.get("request")
            if not isinstance(request, dict):
                continue

            method = request.get("method", "").upper()
            if method not in supported_methods:
                continue

            url = request.get("url", "")
            raw_url = url.get("raw", "") if isinstance(url, dict) else url
            if not isinstance(raw_url, str):
                continue

            raw_url = re.sub(
                r"^\{\{(?:base_url|baseUrl|baseURL)\}\}",
                base_url,
                raw_url,
            )

            parsed = urlsplit(raw_url)
            if (
                parsed.scheme != backend.scheme
                or parsed.hostname != backend.hostname
                or parsed.port != backend.port
            ):
                continue

            path = re.sub(
                r":([a-zA-Z_][a-zA-Z0-9_]*)",
                r"{\1}",
                parsed.path,
            )

            if not re.fullmatch(r"/[a-zA-Z0-9_/{}-]+", path):
                continue
            if "//" in path:
                continue

            endpoints.append(
                EndpointCreate(
                    application_id=payload.application_id,
                    name=f"{method} {path}"[:100],
                    description="Imported from Postman collection",
                    method=method,
                    path=path,
                )
            )

    items = collection.get("item")
    if not isinstance(items, list):
        raise ValueError("Invalid Postman collection")

    extract_items(items)

    if not endpoints:
        raise ValueError("No matching API endpoints found")

    return register_bulk_endpoints(BulkEndpointCreate(endpoints=endpoints))

