from datetime import datetime, timezone
from .repository import create_audit_log, get_audit_logs
from app.modules.api_endpoints.repository import application_exists


def record_api_execution(
    application_id: str,
    endpoint_id: str,
    method: str,
    success: bool,
    duration_ms: float,
    status_code: int | None = None,
    error_code: str | None = None
):

    data = {
        "application_id": application_id,
        "endpoint_id": endpoint_id,
        "event_type": "api_execution",
        "method": method,
        "success": success,
        "status_code": status_code,
        "duration_ms": round(duration_ms, 2),
        "error_code": error_code,
        "actor_type": "admin",
        "created_at": datetime.now(timezone.utc)
    }

    return create_audit_log(data)
def list_audit_logs(
    application_id: str,
    limit: int = 50,
    offset: int = 0,
    success: bool | None = None
):

    if not application_exists(application_id):
        raise ValueError("Application not found")

    if not 1 <= limit <= 100:
        raise ValueError("Limit must be between 1 and 100")

    if offset < 0:
        raise ValueError("Offset cannot be negative")

    return get_audit_logs(
        application_id=application_id,
        limit=limit,
        offset=offset,
        success=success
    )