from .repository import (
    create_application,
    delete_application,
    get_all_applications,
    get_application_by_id,
    update_application,
    update_application_status,
)
from .schemas import (
    ApplicationCreate,
    ApplicationStatusUpdate,
    ApplicationUpdate,
)


class ApplicationNotFoundError(ValueError):
    pass


def register_application(application: ApplicationCreate) -> dict:
    data = application.model_dump(mode="json")

    if data["integration_method"] == "openapi" and not data["openapi_url"]:
        raise ValueError("OpenAPI URL is required")

    return create_application(data)


def list_applications() -> list[dict]:
    return get_all_applications()


def get_application_details(application_id: str) -> dict:
    application = get_application_by_id(application_id)
    if application is None:
        raise ApplicationNotFoundError("Application not found")
    return application


def modify_application(
    application_id: str,
    payload: ApplicationUpdate,
) -> dict:
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        raise ValueError("No fields provided to update")

    existing = get_application_by_id(application_id)
    if existing is None:
        raise ApplicationNotFoundError("Application not found")

    method = data.get("integration_method", existing["integration_method"])
    openapi_url = data.get("openapi_url", existing["openapi_url"])
    if method == "openapi" and not openapi_url:
        raise ValueError("OpenAPI URL is required")

    updated = update_application(application_id, data)
    if updated is None:
        raise ApplicationNotFoundError("Application not found")
    return updated


def change_application_status(
    application_id: str,
    payload: ApplicationStatusUpdate,
) -> dict:
    if payload.status == "rejected" and not payload.reason.strip():
        raise ValueError("A reason is required when rejecting an application")

    updated = update_application_status(
        application_id, payload.status, payload.reason
    )
    if updated is None:
        raise ApplicationNotFoundError("Application not found")
    return {
        "message": f"Application status changed to {payload.status}",
        "application": updated,
    }


def remove_application(application_id: str) -> dict:
    deleted = delete_application(application_id)
    if not deleted:
        raise ApplicationNotFoundError("Application not found")
    return {"message": "Application deleted"}
