from fastapi import APIRouter, HTTPException, Response

from .schemas import CredentialConfiguration
from .service import (
    configure_credentials,
    retrieve_credentials
)


router = APIRouter(
    prefix="/api/credentials",
    tags=["API Credentials"]
)


@router.put("/{application_id}")
def configure_application_credentials(
    application_id: str,
    payload: CredentialConfiguration,
    response: Response
):

    response.headers["Cache-Control"] = "no-store"

    try:
        return configure_credentials(
            application_id,
            payload
        )

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )


@router.get("/{application_id}")
def get_application_credentials(
    application_id: str,
    response: Response
):

    response.headers["Cache-Control"] = "no-store"

    try:
        return retrieve_credentials(application_id)

    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )