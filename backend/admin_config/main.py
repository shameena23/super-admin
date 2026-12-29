"""Local server only. From backend/: python dev_member2.py"""
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import db  # noqa: F401  (loads .env before CORS_ORIGINS is read)
from .router import router

ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
           if o.strip() and o.strip() != "*"]

app = FastAPI(title="Admin config")


@app.middleware("http")
async def reject_foreign_writes(request: Request, call_next):
    # Sign-in may be a cookie, so writes from unknown origins are refused.
    origin = request.headers.get("origin")
    if request.method not in {"GET", "HEAD", "OPTIONS"} and origin and origin not in ORIGINS:
        return JSONResponse(status_code=403, content={"detail": "Untrusted request origin"})
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_credentials=True,
                   allow_methods=["GET", "POST", "PUT", "DELETE"],
                   allow_headers=["Content-Type", "Authorization"])
app.include_router(router)
