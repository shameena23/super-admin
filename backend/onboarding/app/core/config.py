import os
from dotenv import load_dotenv

load_dotenv()

CUSTOMER_BACKEND_URL = os.getenv(
    "CUSTOMER_BACKEND_URL", "http://localhost:8000"
).rstrip("/")

SUPERADMIN_ADMIN_KEY = os.getenv("SUPERADMIN_ADMIN_KEY", "")
