from typing import Any, Literal

from pydantic import BaseModel, Field, SecretStr


class SwaggerAuth(BaseModel):
    auth_type: Literal["basic", "bearer", "api_key"]
    header_name: str = Field(
        default="Authorization",
        pattern=r"^[a-zA-Z0-9-]+$",
        max_length=100,
    )
    username: str | None = Field(default=None, max_length=200)
    secret: SecretStr


class OpenAPIImport(BaseModel):
    application_id: str = Field(min_length=1)
    specification: dict[str, Any]


class AutoDiscoverRequest(BaseModel):
    application_id: str = Field(min_length=1)
    swagger_auth: SwaggerAuth | None = None


class PostmanImport(BaseModel):
    application_id: str = Field(min_length=1)
    collection: dict[str, Any]
