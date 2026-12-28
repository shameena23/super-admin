import os

from app.core.secret_crypto import encrypt_secret, mask_secret
from app.modules.api_endpoints.repository import application_exists

from .repository import (
    delete_credential_configuration,
    get_credential_configuration,
    list_credential_configurations,
    revoke_endpoint_permissions,
    save_credential_configuration,
)
from .schemas import CredentialConfiguration


def configure_credentials(
    application_id: str,
    payload: CredentialConfiguration,
):
    if not application_exists(application_id):
        raise ValueError("Application not found")

    if payload.authentication_type in ("bearer", "basic"):
        if payload.header_name.lower() != "authorization":
            raise ValueError(
                "Bearer and Basic authentication require the Authorization header"
            )

    if payload.authentication_type == "api_key":
        allowed_headers = {
            "x-api-key",
            "api-key",
            "x-auth-token",
            "authorization",
        }
        if payload.header_name.lower() not in allowed_headers:
            raise ValueError("Unsupported API key header")

    key_name = payload.name.strip()
    new_data = {
        "name": key_name,
        "authentication_type": payload.authentication_type,
        "header_name": payload.header_name,
        "environment_variable": None,
        "encrypted_secret": None,
        "secret_mask": None,
    }

    if payload.secret:
        new_data["encrypted_secret"] = encrypt_secret(payload.secret)
        new_data["secret_mask"] = mask_secret(payload.secret)
    else:
        expected_prefix = f"CUSTOMER_API_{application_id.upper()}_"
        if not payload.environment_variable.startswith(expected_prefix):
            raise ValueError(
                "Environment variable must belong to this application"
            )
        if not os.getenv(payload.environment_variable):
            raise ValueError(
                "Credential environment variable is not configured"
            )
        new_data["environment_variable"] = payload.environment_variable

    existing = get_credential_configuration(
        application_id, include_encrypted=True, name=key_name
    )
    changed = existing is None or any(
        existing.get(field) != new_data.get(field)
        for field in (
            "authentication_type",
            "header_name",
            "environment_variable",
            "secret_mask",
        )
    )

    revoked_count = (
        revoke_endpoint_permissions(application_id) if changed else 0
    )

    configuration = save_credential_configuration(
        application_id=application_id,
        data=new_data,
    )

    return {
        "message": "Credential configuration saved",
        "configuration": configuration,
        "credentials_changed": changed,
        "revoked_endpoints": revoked_count,
    }


def retrieve_credentials(application_id: str):
    if not application_exists(application_id):
        raise ValueError("Application not found")

    configuration = get_credential_configuration(application_id)
    if configuration is None:
        raise ValueError("Credential configuration not found")

    return configuration


def retrieve_all_credentials(application_id: str) -> list[dict]:
    if not application_exists(application_id):
        raise ValueError("Application not found")
    return list_credential_configurations(application_id)


def remove_credential(application_id: str, credential_id: str) -> dict:
    if not application_exists(application_id):
        raise ValueError("Application not found")
    if not delete_credential_configuration(application_id, credential_id):
        raise ValueError("Credential not found")
    return {"message": "Credential deleted"}
