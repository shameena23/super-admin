from pydantic import BaseModel, HttpUrl, SecretStr


class UnifiedDiscoveryRequest(BaseModel):
    backend_url: HttpUrl
    integration_key: SecretStr | None = None