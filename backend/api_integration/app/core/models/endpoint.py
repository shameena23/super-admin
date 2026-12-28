from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.models.application import generate_id, utc_now


class ApiEndpoint(Base):
    __tablename__ = "api_endpoints"
    __table_args__ = (
        UniqueConstraint(
            "application_id",
            "method",
            "path",
            name="uq_endpoint_app_method_path",
        ),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=generate_id
    )
    application_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("applications.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(
        Text, nullable=False, default=""
    )
    method: Mapped[str] = mapped_column(String(10), nullable=False)
    path: Mapped[str] = mapped_column(String(500), nullable=False)
    authentication_type: Mapped[str] = mapped_column(
        String(20), nullable=False, default="unknown"
    )
    authentication_manually_configured: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    path_parameters: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=dict
    )
    query_parameters: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=dict
    )
    request_schema: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=dict
    )
    response_schema: Mapped[dict] = mapped_column(
        JSON, nullable=False, default=dict
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="pending", index=True
    )
    approved: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    status_reason: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )
    status_updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    write_enabled: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    write_permission_reason: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )
    write_permission_updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    bodyless_allowed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    bodyless_permission_reason: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )
    bodyless_permission_updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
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
            "application_id": self.application_id,
            "name": self.name,
            "description": self.description,
            "method": self.method,
            "path": self.path,
            "authentication_type": self.authentication_type,
            "authentication_manually_configured": (
                self.authentication_manually_configured
            ),
            "path_parameters": self.path_parameters,
            "query_parameters": self.query_parameters,
            "request_schema": self.request_schema,
            "response_schema": self.response_schema,
            "status": self.status,
            "approved": self.approved,
            "status_reason": self.status_reason,
            "status_updated_at": self.status_updated_at,
            "approved_at": self.approved_at,
            "write_enabled": self.write_enabled,
            "write_permission_reason": self.write_permission_reason,
            "write_permission_updated_at": self.write_permission_updated_at,
            "bodyless_allowed": self.bodyless_allowed,
            "bodyless_permission_reason": self.bodyless_permission_reason,
            "bodyless_permission_updated_at": (
                self.bodyless_permission_updated_at
            ),
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

