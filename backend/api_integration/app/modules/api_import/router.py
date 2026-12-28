from fastapi import APIRouter, HTTPException
from .auto_discover import auto_discover_apis
from .postman import import_postman
from .schemas import AutoDiscoverRequest, OpenAPIImport, PostmanImport
from .service import import_openapi

router = APIRouter(
    prefix="/api/import",
    tags=["API Import"]
)


@router.post("/openapi")
def import_openapi_specification(payload: OpenAPIImport):

    try:
        return import_openapi(payload)

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

@router.post("/discover")
def discover_apis(payload: AutoDiscoverRequest):

    try:
        return auto_discover_apis(payload)

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

@router.post("/postman")
def import_postman_collection(payload: PostmanImport):

    try:
        return import_postman(payload)

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )