from typing import Literal

from pydantic import BaseModel, Field, HttpUrl


class OnboardingRegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=6, max_length=128)
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    base_url: HttpUrl
    integration_method: Literal["openapi", "manual"]
    openapi_url: HttpUrl | None = None


class CustomerLoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class PortalDiscoverRequest(BaseModel):
    integration_key: str | None = None
