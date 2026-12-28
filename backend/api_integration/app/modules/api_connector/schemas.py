from pydantic import BaseModel, Field
from typing import Any

class EndpointExecutionRequest(BaseModel):

    query_parameters: dict[
        str, str | int | float | bool
    ] = Field(default_factory=dict)

    path_parameters: dict[
        str, str | int
    ] = Field(default_factory=dict)

    request_body: dict[str, Any] | None = None