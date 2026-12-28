from typing import Any, Literal

from pydantic import BaseModel, Field, HttpUrl

from app.modules.api_import.schemas import SwaggerAuth


class OnboardingRegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=6, max_length=128)
    # Optional initial business for backward compatibility
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str = ""
    base_url: HttpUrl | None = None
    integration_method: Literal["openapi", "manual"] = "openapi"
    openapi_url: HttpUrl | None = None


class CustomerLoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class CreateCompanyRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = ""
    base_url: HttpUrl
    integration_method: Literal["openapi", "manual"]
    openapi_url: HttpUrl | None = None


class ProfileUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    company_name: str | None = Field(default=None, max_length=120)
    job_title: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=30)


class PlanUpdateRequest(BaseModel):
    plan_tier: Literal["free", "pro", "business"]
    keep_company_ids: list[str] | None = None


class PortalDiscoverRequest(BaseModel):
    integration_key: str | None = None
    swagger_auth: SwaggerAuth | None = None


class PortalOpenAPIImportRequest(BaseModel):
    specification: dict[str, Any]
