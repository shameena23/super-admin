from fastapi import APIRouter, HTTPException

from .schemas import (
    ApplicationCreate,
    ApplicationStatusUpdate,
    ApplicationUpdate,
)
from .service import (
    ApplicationNotFoundError,
    change_application_status,
    get_application_details,
    list_applications,
    modify_application,
    register_application,
    remove_application,
)

router = APIRouter(
    prefix="/api/applications",
    tags=["Applications"],
)


@router.post("/", status_code=201)
def create(application: ApplicationCreate):
    try:
        return register_application(application)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/")
def get_all():
    return list_applications()


@router.get("/{application_id}")
def get_one(application_id: str):
    try:
        return get_application_details(application_id)
    except ApplicationNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.patch("/{application_id}")
def update_one(application_id: str, payload: ApplicationUpdate):
    try:
        return modify_application(application_id, payload)
    except ApplicationNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/{application_id}/status")
def update_status(application_id: str, payload: ApplicationStatusUpdate):
    try:
        return change_application_status(application_id, payload)
    except ApplicationNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{application_id}")
def delete_one(application_id: str):
    try:
        return remove_application(application_id)
    except ApplicationNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
