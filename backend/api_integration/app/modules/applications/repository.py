from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.database import get_session
from app.core.models import Application


def create_application(data: dict) -> dict:
    with get_session() as session:
        app_obj = Application(
            name=data["name"],
            description=data.get("description", ""),
            base_url=data["base_url"],
            integration_method=data["integration_method"],
            openapi_url=data.get("openapi_url"),
            owner_id=data.get("owner_id"),
            status="registered",
            approved=False,
        )
        session.add(app_obj)
        try:
            session.flush()
        except IntegrityError:
            raise ValueError("This application is already registered") from None

        return app_obj.to_dict()


def get_applications_by_owner(owner_id: str) -> list[dict]:
    with get_session() as session:
        stmt = (
            select(Application)
            .where(Application.owner_id == owner_id)
            .order_by(Application.created_at.desc())
        )
        return [app_obj.to_dict() for app_obj in session.scalars(stmt).all()]


def get_all_applications() -> list[dict]:
    with get_session() as session:
        stmt = select(Application).order_by(Application.created_at.desc())
        apps = session.scalars(stmt).all()
        return [app_obj.to_dict() for app_obj in apps]


def get_application_by_id(application_id: str) -> dict | None:
    with get_session() as session:
        app_obj = session.get(Application, application_id)
        return app_obj.to_dict() if app_obj else None


def get_application_by_base_url(base_url: str) -> dict | None:
    normalized = base_url.rstrip("/")
    with get_session() as session:
        stmt = select(Application).where(
            Application.base_url.in_([normalized, normalized + "/"])
        )
        app_obj = session.scalar(stmt)
        return app_obj.to_dict() if app_obj else None


def update_application(application_id: str, data: dict) -> dict | None:
    with get_session() as session:
        app_obj = session.get(Application, application_id)
        if app_obj is None:
            return None

        for field, value in data.items():
            setattr(app_obj, field, value)

        app_obj.updated_at = datetime.now(timezone.utc)

        try:
            session.flush()
        except IntegrityError:
            raise ValueError(
                "An application with this name or base URL already exists"
            ) from None

        return app_obj.to_dict()


def update_application_status(
    application_id: str,
    status: str,
    reason: str = "",
) -> dict | None:
    with get_session() as session:
        app_obj = session.get(Application, application_id)
        if app_obj is None:
            return None

        app_obj.status = status
        app_obj.approved = status == "approved"
        app_obj.status_reason = reason.strip() or None
        app_obj.updated_at = datetime.now(timezone.utc)
        session.flush()
        return app_obj.to_dict()


def delete_application(application_id: str) -> bool:
    with get_session() as session:
        app_obj = session.get(Application, application_id)
        if app_obj is None:
            return False
        session.delete(app_obj)
        session.flush()
        return True
