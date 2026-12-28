from app.modules.api_endpoints.repository import get_endpoint_by_id
from app.modules.applications.repository import get_application_by_id


def get_endpoint(endpoint_id: str) -> dict | None:
    return get_endpoint_by_id(endpoint_id)


def get_application(application_id: str) -> dict | None:
    return get_application_by_id(application_id)
