import base64
import hashlib
import os

from cryptography.fernet import Fernet, InvalidToken


def _get_fernet() -> Fernet:
    raw_key = os.getenv("CREDENTIALS_ENCRYPTION_KEY") or os.getenv(
        "SUPERADMIN_ADMIN_KEY", ""
    )
    if not raw_key:
        raise ValueError("Encryption key is not configured")

    digest = hashlib.sha256(raw_key.encode("utf-8")).digest()
    fernet_key = base64.urlsafe_b64encode(digest)
    return Fernet(fernet_key)


def encrypt_secret(plaintext: str) -> str:
    return _get_fernet().encrypt(plaintext.encode("utf-8")).decode("ascii")


def decrypt_secret(ciphertext: str) -> str:
    try:
        return (
            _get_fernet()
            .decrypt(ciphertext.encode("ascii"))
            .decode("utf-8")
        )
    except InvalidToken:
        raise ValueError("Unable to decrypt stored API credentials") from None


def mask_secret(secret: str) -> str:
    if len(secret) <= 4:
        return "••••"
    return "•" * 8 + secret[-4:]
