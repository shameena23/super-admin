import os
from dotenv import load_dotenv

load_dotenv()

ALLOWED_BACKEND_URLS = {
    url.strip().rstrip("/")
    for url in os.getenv("ALLOWED_BACKEND_URLS", "").split(",")
    if url.strip()
}

MAX_API_RESPONSE_SIZE = 5 * 1024 * 1024