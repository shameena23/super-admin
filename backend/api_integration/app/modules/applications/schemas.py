from pydantic import BaseModel, Field, HttpUrl
from typing import Literal


class ApplicationCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    base_url: HttpUrl
    integration_method: Literal["openapi", "manual"]
    openapi_url: HttpUrl | None = None


class ApplicationUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = None
    base_url: HttpUrl | None = None
    integration_method: Literal["openapi", "manual"] | None = None
    openapi_url: HttpUrl | None = None


class ApplicationStatusUpdate(BaseModel):
    status: Literal["approved", "disabled", "rejected"]
    reason: str = Field(default="", max_length=500)
