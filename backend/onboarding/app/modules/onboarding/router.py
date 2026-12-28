from fastapi import APIRouter, HTTPException

from .schemas import OnboardingRegisterRequest
from .service import register_customer_and_app

router = APIRouter(
    prefix="/api/onboarding",
    tags=["Onboarding"],
)


@router.post("/register", status_code=201)
def register_customer_website(payload: OnboardingRegisterRequest):
    try:
        return register_customer_and_app(payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
