import secrets
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def generate_id() -> str:
    return secrets.token_hex(12)


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=generate_id
    )
    name: Mapped[str] = mapped_column(
        String(100), nullable=False, unique=True
    )
    description: Mapped[str] = mapped_column(
        Text, nullable=False, default=""
    )
    base_url: Mapped[str] = mapped_column(
        String(500), nullable=False, unique=True
    )
    integration_method: Mapped[str] = mapped_column(
        String(20), nullable=False
    )
    openapi_url: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="registered"
    )
    approved: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    plan_paused: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    owner_id: Mapped[str | None] = mapped_column(
        String(36), nullable=True, index=True
    )
    status_reason: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "base_url": self.base_url,
            "integration_method": self.integration_method,
            "openapi_url": self.openapi_url,
            "status": self.status,
            "approved": self.approved,
            "plan_paused": self.plan_paused,
            "owner_id": self.owner_id,
            "status_reason": self.status_reason,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

