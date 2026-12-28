from pydantic import BaseModel, Field, HttpUrl


class NetworkDiscoveryRequest(BaseModel):
    application_id: str = Field(min_length=1)
    frontend_url: HttpUrl
    duration_seconds: int = Field(
        default=60,
        ge=15,
        le=300
    )