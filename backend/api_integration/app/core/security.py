import os
import secrets

from dotenv import load_dotenv
from fastapi import HTTPException, Security
from fastapi.security import APIKeyHeader

load_dotenv()

admin_key_header = APIKeyHeader(
    name="X-Admin-Key",
    auto_error=False
)


def require_admin(
    api_key: str | None = Security(admin_key_header)
):
    expected_key = os.getenv("SUPERADMIN_ADMIN_KEY")

    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="Admin authentication is not configured"
        )

    if not api_key or not secrets.compare_digest(
        api_key, expected_key
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid or missing admin credentials"
        )

    return True