from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.modules.onboarding.router import router as onboarding_router

app = FastAPI(title="SuperAdmin Platform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(onboarding_router)


@app.get("/")
def home():
    return {"message": "SuperAdmin Platform API is running"}
