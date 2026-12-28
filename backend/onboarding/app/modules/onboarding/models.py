from datetime import datetime

from sqlalchemy import DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.core.models.application import generate_id, utc_now


class CustomerAccount(Base):
    __tablename__ = "customer_accounts"

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=generate_id
    )
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(254), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    application_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    plan_tier: Mapped[str] = mapped_column(
        String(32), nullable=False, default="free"
    )
    company_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    job_title: Mapped[str | None] = mapped_column(String(100), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "full_name": self.full_name,
            "email": self.email,
            "application_id": self.application_id,
            "plan_tier": self.plan_tier,
            "company_name": self.company_name,
            "job_title": self.job_title,
            "phone": self.phone,
            "created_at": self.created_at,
        }
