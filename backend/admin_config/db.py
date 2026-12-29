"""TiDB connection over verified TLS."""
import os
import ssl
from pathlib import Path

import pymysql
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
if not os.getenv("RENDER") and os.getenv("APP_ENV", "development") == "development":
    load_dotenv(ROOT / ".env", interpolate=False)


class DatabaseNotConfigured(RuntimeError):
    pass


def tls_context() -> ssl.SSLContext:
    ca = os.getenv("DB_SSL_CA")
    if not ca or os.getenv("DB_SSL_VERIFY", "").lower() != "true":
        raise DatabaseNotConfigured("DB_SSL_CA and DB_SSL_VERIFY=true are required")
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)  # verifies certificate and host name
    context.load_verify_locations(cafile=str(ROOT / ca))
    return context


def connect():
    missing = [k for k in ("DB_HOST", "DB_USER", "DB_PASSWORD") if not os.getenv(k)]
    if missing:
        raise DatabaseNotConfigured("Missing " + ", ".join(missing))
    return pymysql.connect(
        host=os.environ["DB_HOST"], port=int(os.getenv("DB_PORT", "4000")),
        user=os.environ["DB_USER"], password=os.environ["DB_PASSWORD"],
        database=os.getenv("DB_NAME", "super_admin_dev"), charset="utf8mb4",
        ssl=tls_context(), connect_timeout=5, read_timeout=10, write_timeout=10,
        cursorclass=pymysql.cursors.DictCursor)
