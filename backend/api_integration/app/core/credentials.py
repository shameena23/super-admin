import base64
import os

from dotenv import load_dotenv

from app.core.secret_crypto import decrypt_secret
from app.modules.api_credentials.repository import get_credential_configuration

load_dotenv()


def get_api_credentials(
    application_id: str,
    authentication_type: str | None = None,
):
    configuration = get_credential_configuration(
        application_id,
        include_encrypted=True,
        authentication_type=authentication_type,
    )
    if configuration is None and authentication_type is not None:
        configuration = get_credential_configuration(
            application_id, include_encrypted=True
        )
    if configuration is None:
        return None

    encrypted_secret = configuration.get("encrypted_secret")
    if encrypted_secret:
        secret = decrypt_secret(encrypted_secret)
    else:
        environment_variable = configuration.get("environment_variable") or ""
        expected_prefix = f"CUSTOMER_API_{application_id.upper()}_"
        if not environment_variable.startswith(expected_prefix):
            raise ValueError("Invalid credential reference")
        secret = os.getenv(environment_variable)

    if not secret:
        raise ValueError("API credentials are not configured")

    return {
        "authentication_type": configuration["authentication_type"],
        "header_name": configuration["header_name"],
        "secret": secret,
    }


def build_auth_headers(application_id: str, authentication_type: str):
    if authentication_type == "none":
        return {}

    credentials = get_api_credentials(application_id, authentication_type)
    if credentials is None:
        raise ValueError("API credentials are not configured")

    if authentication_type != credentials["authentication_type"]:
        raise ValueError("Authentication type does not match")

    if authentication_type == "api_key":
        allowed_headers = {
            "x-api-key",
            "api-key",
            "x-auth-token",
            "authorization",
        }
        header_name = credentials["header_name"]
        if header_name.lower() not in allowed_headers:
            raise ValueError("Unsupported API key header")
        return {header_name: credentials["secret"]}

    if authentication_type == "bearer":
        return {"Authorization": f"Bearer {credentials['secret']}"}

    if authentication_type == "basic":
        encoded = base64.b64encode(
            credentials["secret"].encode("utf-8")
        ).decode("ascii")
        return {"Authorization": f"Basic {encoded}"}

    raise ValueError("Unsupported authentication type")
