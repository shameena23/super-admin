from pydantic import BaseModel, HttpUrl, SecretStr

from app.modules.api_import.schemas import SwaggerAuth


class UnifiedDiscoveryRequest(BaseModel):
    backend_url: HttpUrl
    integration_key: SecretStr | None = None
    swagger_auth: SwaggerAuth | None = None
