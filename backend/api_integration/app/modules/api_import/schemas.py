from pydantic import BaseModel, Field
from typing import Any


class OpenAPIImport(BaseModel):
    application_id: str = Field(min_length=1)
    specification: dict[str, Any]

class AutoDiscoverRequest(BaseModel):
    application_id: str = Field(min_length=1)

class PostmanImport(BaseModel):
    application_id: str = Field(min_length=1)
    collection: dict[str, Any]