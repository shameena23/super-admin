from sqlalchemy import desc, func, select

from app.core.database import get_session
from app.core.models import AuditLog


def create_audit_log(data: dict) -> str:
    with get_session() as session:
        log = AuditLog(
            application_id=data["application_id"],
            endpoint_id=data["endpoint_id"],
            event_type=data.get("event_type", "api_execution"),
            method=data["method"],
            success=data["success"],
            status_code=data.get("status_code"),
            duration_ms=data["duration_ms"],
            error_code=data.get("error_code"),
            actor_type=data.get("actor_type", "admin"),
            created_at=data["created_at"],
        )
        session.add(log)
        session.flush()
        return log.id


def get_audit_logs(
    application_id: str,
    limit: int = 50,
    offset: int = 0,
    success: bool | None = None,
) -> dict:
    with get_session() as session:
        base_filter = [AuditLog.application_id == application_id]
        if success is not None:
            base_filter.append(AuditLog.success == success)

        total_stmt = select(func.count(AuditLog.id)).where(*base_filter)
        total = session.scalar(total_stmt) or 0

        logs_stmt = (
            select(AuditLog)
            .where(*base_filter)
            .order_by(desc(AuditLog.created_at), desc(AuditLog.id))
            .offset(offset)
            .limit(limit)
        )
        logs = session.scalars(logs_stmt).all()

        return {
            "total": total,
            "limit": limit,
            "offset": offset,
            "logs": [log.to_dict() for log in logs],
        }
