from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.database import get_session
from app.modules.applications.repository import get_application_by_id
from app.modules.applications.schemas import ApplicationCreate
from app.modules.applications.service import register_application

from ...core.security import create_access_token, hash_password, verify_password
from .models import CustomerAccount
from .schemas import CustomerLoginRequest, OnboardingRegisterRequest


def _portal_state(application: dict) -> str:
    if application.get("approved") is True:
        return "approved"
    if application.get("status") in ("rejected", "disabled"):
        return "rejected"
    return "pending"


def register_customer_and_app(payload: OnboardingRegisterRequest) -> dict:
    email = payload.email.strip().lower()
    with get_session() as session:
        existing = session.scalar(
            select(CustomerAccount).where(CustomerAccount.email == email)
        )
        if existing is not None:
            raise ValueError("An account with this email already exists")

    app_data = register_application(
        ApplicationCreate(
            name=payload.name,
            description=payload.description,
            base_url=payload.base_url,
            integration_method=payload.integration_method,
            openapi_url=payload.openapi_url,
        )
    )

    with get_session() as session:
        account = CustomerAccount(
            full_name=payload.full_name.strip(),
            email=email,
            password_hash=hash_password(payload.password),
            application_id=app_data["id"],
        )
        session.add(account)
        try:
            session.flush()
        except IntegrityError:
            raise ValueError("An account with this email already exists") from None
        customer = account.to_dict()

    token = create_access_token(customer["id"], app_data["id"])
    return {
        "message": "Application submitted for SuperAdmin approval",
        "token": token,
        "customer": customer,
        "application": app_data,
        "portal_state": _portal_state(app_data),
    }


def login_customer(payload: CustomerLoginRequest) -> dict:
    email = payload.email.strip().lower()
    with get_session() as session:
        account = session.scalar(
            select(CustomerAccount).where(CustomerAccount.email == email)
        )
        if account is None or not verify_password(
            payload.password, account.password_hash
        ):
            raise ValueError("Invalid email or password")
        customer = account.to_dict()

    application = get_application_by_id(customer["application_id"])
    if application is None:
        raise ValueError("Associated application not found")

    token = create_access_token(customer["id"], application["id"])
    return {
        "token": token,
        "customer": customer,
        "application": application,
        "portal_state": _portal_state(application),
    }


def get_portal_status(customer_id: str) -> dict:
    with get_session() as session:
        account = session.get(CustomerAccount, customer_id)
        if account is None:
            raise ValueError("Customer account not found")
        customer = account.to_dict()

    application = get_application_by_id(customer["application_id"])
    if application is None:
        raise ValueError("Application not found")

    return {
        "customer": customer,
        "application": application,
        "portal_state": _portal_state(application),
        "review_window_hours": 24,
    }
