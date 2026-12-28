from fastapi import APIRouter, HTTPException, Query
from .service import list_audit_logs


router = APIRouter(
    prefix="/api/audit-logs",
    tags=["Audit Logs"]
)


@router.get("/{application_id}")
def retrieve_audit_logs(
    application_id: str,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    success: bool | None = None
):

    try:
        return list_audit_logs(
            application_id=application_id,
            limit=limit,
            offset=offset,
            success=success
        )

    except ValueError as e:
        raise HTTPException(
            status_code=404,
            detail=str(e)
        )