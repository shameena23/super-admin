from datetime import datetime, timezone

from sqlalchemy import select, update

from app.core.database import get_session
from app.core.models import ApiCredential, ApiEndpoint


def save_credential_configuration(
    application_id: str,
    data: dict,
) -> dict:
    now = datetime.now(timezone.utc)

    with get_session() as session:
        stmt = select(ApiCredential).where(
            ApiCredential.application_id == application_id
        )
        credential = session.scalar(stmt)

        if credential is None:
            credential = ApiCredential(
                application_id=application_id,
                authentication_type=data["authentication_type"],
                header_name=data["header_name"],
                environment_variable=data.get("environment_variable"),
                encrypted_secret=data.get("encrypted_secret"),
                secret_mask=data.get("secret_mask"),
                created_at=now,
                updated_at=now,
            )
            session.add(credential)
        else:
            credential.authentication_type = data["authentication_type"]
            credential.header_name = data["header_name"]
            credential.environment_variable = data.get("environment_variable")
            credential.encrypted_secret = data.get("encrypted_secret")
            credential.secret_mask = data.get("secret_mask")
            credential.updated_at = now

        session.flush()
        return credential.to_dict()


def get_credential_configuration(
    application_id: str,
    include_encrypted: bool = False,
) -> dict | None:
    with get_session() as session:
        stmt = select(ApiCredential).where(
            ApiCredential.application_id == application_id
        )
        credential = session.scalar(stmt)
        if credential is None:
            return None

        result = credential.to_dict()
        if include_encrypted:
            result["encrypted_secret"] = credential.encrypted_secret
        return result


def revoke_endpoint_permissions(application_id: str) -> int:
    now = datetime.now(timezone.utc)

    with get_session() as session:
        stmt = (
            update(ApiEndpoint)
            .where(
                ApiEndpoint.application_id == application_id,
                ApiEndpoint.authentication_type != "none",
                ApiEndpoint.status == "approved",
            )
            .values(
                approved=False,
                status="pending",
                status_reason="Credential configuration changed",
                status_updated_at=now,
                write_enabled=False,
                write_permission_reason="Credentials changed",
                write_permission_updated_at=now,
                bodyless_allowed=False,
                bodyless_permission_reason="Credentials changed",
                bodyless_permission_updated_at=now,
                updated_at=now,
            )
        )
        result = session.execute(stmt)
        return result.rowcount or 0
