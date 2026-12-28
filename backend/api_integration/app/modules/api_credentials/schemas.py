from typing import Literal

from pydantic import BaseModel, Field, model_validator


class CredentialConfiguration(BaseModel):
    name: str = Field(
        default="Default Key",
        min_length=1,
        max_length=100,
    )

    authentication_type: Literal["api_key", "bearer", "basic"]

    header_name: str = Field(
        default="Authorization",
        pattern=r"^[a-zA-Z0-9-]+$",
        max_length=100,
    )

    environment_variable: str | None = Field(
        default=None,
        pattern=r"^CUSTOMER_API_[A-Z0-9_]+$",
        max_length=100,
    )

    secret: str | None = Field(
        default=None,
        min_length=1,
        max_length=2048,
    )

    @model_validator(mode="after")
    def validate_secret_source(self):
        if not self.environment_variable and not self.secret:
            raise ValueError(
                "Either environment_variable or secret must be provided"
            )
        return self
