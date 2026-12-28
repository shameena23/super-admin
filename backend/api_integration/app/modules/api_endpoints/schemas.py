from pydantic import BaseModel, Field
from typing import Literal


class EndpointCreate(BaseModel):
    application_id: str
    name: str = Field(min_length=1, max_length=100)
    description: str = ""

    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"]

    path: str = Field(pattern=r"^/([^/?#\\][^?#\\]*)?$")

    authentication_type: Literal[
        "none",
        "bearer",
        "api_key",
        "basic",
        "oauth2",
        "openid",
        "multiple",
        "unknown"
    ] = "unknown"

    path_parameters: dict = Field(default_factory=dict)
    query_parameters: dict = Field(default_factory=dict)
    request_schema: dict = Field(default_factory=dict)
    response_schema: dict = Field(default_factory=dict)
class BulkEndpointCreate(BaseModel):
    endpoints: list[EndpointCreate] = Field(
        min_length=1,
        max_length=500
    )
class EndpointStatusUpdate(BaseModel):
    status: Literal[
        "approved",
        "rejected",
        "disabled",
        "pending"
    ]

    reason: str = Field(default="", max_length=500)

class BulkEndpointStatusUpdate(BaseModel):
    application_id: str

    endpoint_ids: list[str] = Field(
        min_length=1,
        max_length=500
    )

    status: Literal[
        "approved",
        "rejected",
        "disabled",
        "pending"
    ]

    reason: str = Field(
        default="",
        max_length=500
    )
class EndpointAuthenticationUpdate(BaseModel):

    authentication_type: Literal[
        "none",
        "api_key",
        "bearer",
        "basic",
        "oauth2",
        "openid",
        "multiple",
        "unknown"
    ]
class EndpointWritePermissionUpdate(BaseModel):

    write_enabled: bool

    reason: str = Field(
        default="",
        max_length=500
    )
class EndpointBodylessUpdate(BaseModel):
    bodyless_allowed: bool
    reason: str = Field(default="", max_length=500)