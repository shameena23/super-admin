from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.models.application import generate_id, utc_now


class ApiCredential(Base):
    __tablename__ = "api_credentials"
    __table_args__ = (
        UniqueConstraint(
            "application_id",
            "name",
            name="uq_credential_app_name",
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
    name: Mapped[str] = mapped_column(
        String(100), nullable=False, default="Default Key"
    )
    authentication_type: Mapped[str] = mapped_column(
        String(20), nullable=False
    )
    header_name: Mapped[str] = mapped_column(String(100), nullable=False)
    environment_variable: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )
    encrypted_secret: Mapped[str | None] = mapped_column(Text, nullable=True)
    secret_mask: Mapped[str | None] = mapped_column(String(32), nullable=True)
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
            "authentication_type": self.authentication_type,
            "header_name": self.header_name,
            "environment_variable": self.environment_variable,
            "secret_mask": self.secret_mask,
            "has_encrypted_secret": bool(self.encrypted_secret),
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }


class AuditLog(Base):
    __tablename__ = "api_execution_logs"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=generate_id
    )
    application_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("applications.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    endpoint_id: Mapped[str] = mapped_column(
        String(36), nullable=False, index=True
    )
    event_type: Mapped[str] = mapped_column(
        String(50), nullable=False, default="api_execution"
    )
    method: Mapped[str] = mapped_column(String(10), nullable=False)
    success: Mapped[bool] = mapped_column(
        Boolean, nullable=False, index=True
    )
    status_code: Mapped[int | None] = mapped_column(Integer, nullable=True)
    duration_ms: Mapped[float] = mapped_column(Float, nullable=False)
    error_code: Mapped[str | None] = mapped_column(String(100), nullable=True)
    actor_type: Mapped[str] = mapped_column(
        String(50), nullable=False, default="admin"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "application_id": self.application_id,
            "endpoint_id": self.endpoint_id,
            "event_type": self.event_type,
            "method": self.method,
            "success": self.success,
            "status_code": self.status_code,
            "duration_ms": self.duration_ms,
            "error_code": self.error_code,
            "actor_type": self.actor_type,
            "created_at": self.created_at,
        }

