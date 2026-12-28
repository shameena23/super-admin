from fastapi import APIRouter, HTTPException, Response

from .service import execute_endpoint
from .schemas import EndpointExecutionRequest
from app.core.exceptions import ConnectorError


router = APIRouter(
    prefix="/api/connector",
    tags=["API Connector"]
)


def handle_connector_error(error: ConnectorError):

    detail = {
        "status": "error",
        "error_code": error.error_code,
        "message": error.message
    }

    if error.customer_status_code is not None:
        detail["customer_status_code"] = (
            error.customer_status_code
        )

    raise HTTPException(
        status_code=error.status_code,
        detail=detail,
        headers={"Cache-Control": "no-store"}
    )


@router.get("/execute/{endpoint_id}")
def execute_get_endpoint(
    endpoint_id: str,
    response: Response
):

    response.headers["Cache-Control"] = "no-store"

    try:

        return execute_endpoint(endpoint_id)

    except ConnectorError as e:

        handle_connector_error(e)

    except ValueError as e:

        raise HTTPException(
            status_code=400,
            detail={
                "status": "error",
                "error_code": "INVALID_REQUEST",
                "message": str(e)
            },
            headers={"Cache-Control": "no-store"}
        )


@router.post("/execute/{endpoint_id}")
def execute_dynamic_endpoint(
    endpoint_id: str,
    payload: EndpointExecutionRequest,
    response: Response
):

    response.headers["Cache-Control"] = "no-store"

    try:

        return execute_endpoint(
            endpoint_id=endpoint_id,
            query_parameters=payload.query_parameters,
            path_parameters=payload.path_parameters,
            request_body=payload.request_body,
            allow_write=True
        )

    except ConnectorError as e:

        handle_connector_error(e)

    except ValueError as e:

        raise HTTPException(
            status_code=400,
            detail={
                "status": "error",
                "error_code": "INVALID_REQUEST",
                "message": str(e)
            },
            headers={"Cache-Control": "no-store"}
        )