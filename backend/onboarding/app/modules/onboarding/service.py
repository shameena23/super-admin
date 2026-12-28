from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.core.database import get_session
from app.core.models import ApiEndpoint, Application
from app.modules.applications.repository import (
    create_application,
    get_application_by_id,
    get_applications_by_owner,
)

from ...core.security import create_access_token, hash_password, verify_password
from .models import CustomerAccount
from .schemas import (
    CreateCompanyRequest,
    CustomerLoginRequest,
    OnboardingRegisterRequest,
    PlanUpdateRequest,
    ProfileUpdateRequest,
)

PLANS = {
    "free": {"tier": "free", "name": "Free Trial", "price": 0, "max_companies": 1, "max_endpoints": 10},
    "pro": {"tier": "pro", "name": "Pro Plan", "price": 1000, "max_companies": 3, "max_endpoints": None},
    "business": {"tier": "business", "name": "Business", "price": 2000, "max_companies": 5, "max_endpoints": None},
}


def portal_state_for(application: dict) -> str:
    if application.get("plan_paused") is True:
        return "paused"
    if application.get("approved") is True:
        return "approved"
    if application.get("status") in ("rejected", "disabled"):
        return "rejected"
    return "pending"


def _list_customer_companies(customer: dict) -> list[dict]:
    owned = get_applications_by_owner(customer["id"])
    legacy_id = customer.get("application_id")
    if legacy_id and all(a["id"] != legacy_id for a in owned):
        legacy = get_application_by_id(legacy_id)
        if legacy:
            owned.append(legacy)
    for comp in owned:
        comp["portal_state"] = portal_state_for(comp)
    return owned


def register_customer_and_app(payload: OnboardingRegisterRequest) -> dict:
    email = payload.email.strip().lower()
    with get_session() as session:
        if session.scalar(select(CustomerAccount).where(CustomerAccount.email == email)):
            raise ValueError("An account with this email already exists")

        account = CustomerAccount(
            full_name=payload.full_name.strip(),
            email=email,
            password_hash=hash_password(payload.password),
            plan_tier="free",
        )
        session.add(account)
        try:
            session.flush()
        except IntegrityError:
            raise ValueError("An account with this email already exists") from None
        customer = account.to_dict()

    app_data = None
    if payload.name and payload.base_url:
        if payload.integration_method == "openapi" and not payload.openapi_url:
            raise ValueError("OpenAPI URL is required")
        app_data = create_application({
            "name": payload.name,
            "description": payload.description,
            "base_url": str(payload.base_url),
            "integration_method": payload.integration_method,
            "openapi_url": str(payload.openapi_url) if payload.openapi_url else None,
            "owner_id": customer["id"],
        })
        app_data["portal_state"] = portal_state_for(app_data)

    token = create_access_token(customer["id"], app_data["id"] if app_data else None)
    return {
        "message": "Account created successfully",
        "token": token,
        "customer": customer,
        "application": app_data,
        "portal_state": app_data["portal_state"] if app_data else None,
    }


def login_customer(payload: CustomerLoginRequest) -> dict:
    email = payload.email.strip().lower()
    with get_session() as session:
        account = session.scalar(select(CustomerAccount).where(CustomerAccount.email == email))
        if account is None or not verify_password(payload.password, account.password_hash):
            raise ValueError("Invalid email or password")
        customer = account.to_dict()

    companies = _list_customer_companies(customer)
    primary = companies[0] if companies else None
    token = create_access_token(customer["id"], primary["id"] if primary else None)
    return {
        "token": token,
        "customer": customer,
        "application": primary,
        "companies": companies,
        "portal_state": primary["portal_state"] if primary else None,
    }


def get_portal_status(customer_id: str) -> dict:
    with get_session() as session:
        account = session.get(CustomerAccount, customer_id)
        if account is None:
            raise ValueError("Customer account not found")
        customer = account.to_dict()

    companies = _list_customer_companies(customer)
    plan = PLANS.get(customer.get("plan_tier", "free"), PLANS["free"])
    active_count = sum(1 for c in companies if not c.get("plan_paused"))
    primary = companies[0] if companies else None
    return {
        "customer": customer,
        "plan": {**plan, "used_companies": active_count},
        "companies": companies,
        "application": primary,
        "portal_state": primary["portal_state"] if primary else None,
        "review_window_hours": 24,
    }


def create_customer_company(customer_id: str, payload: CreateCompanyRequest) -> dict:
    status = get_portal_status(customer_id)
    plan = status["plan"]
    if plan["used_companies"] >= plan["max_companies"]:
        raise PermissionError(
            f"{plan['name']} allows up to {plan['max_companies']} "
            f"active company(s). Upgrade your plan to add more."
        )

    if payload.integration_method == "openapi" and not payload.openapi_url:
        raise ValueError("OpenAPI URL is required")

    app_data = create_application({
        "name": payload.name,
        "description": payload.description,
        "base_url": str(payload.base_url),
        "integration_method": payload.integration_method,
        "openapi_url": str(payload.openapi_url) if payload.openapi_url else None,
        "owner_id": customer_id,
    })
    app_data["portal_state"] = portal_state_for(app_data)
    return app_data


def update_customer_profile(customer_id: str, payload: ProfileUpdateRequest) -> dict:
    data = payload.model_dump(exclude_unset=True)
    with get_session() as session:
        account = session.get(CustomerAccount, customer_id)
        if account is None:
            raise ValueError("Customer account not found")
        for field, value in data.items():
            setattr(account, field, value.strip() if isinstance(value, str) else value)
        session.flush()
        return account.to_dict()


def change_customer_plan(customer_id: str, payload: PlanUpdateRequest) -> dict:
    new_plan = PLANS[payload.plan_tier]
    status = get_portal_status(customer_id)
    companies = status["companies"]
    all_ids = {c["id"] for c in companies}

    if len(companies) > new_plan["max_companies"]:
        keep = payload.keep_company_ids or []
        if len(keep) != new_plan["max_companies"] or not set(keep).issubset(all_ids):
            raise ValueError(
                f"Select exactly {new_plan['max_companies']} company(s) to keep active on {new_plan['name']}"
            )
        keep_set = set(keep)
    else:
        keep_set = all_ids

    with get_session() as session:
        account = session.get(CustomerAccount, customer_id)
        if account is None:
            raise ValueError("Customer account not found")
        account.plan_tier = payload.plan_tier

        for cid in all_ids:
            paused = cid not in keep_set
            session.execute(
                update(Application).where(Application.id == cid).values(plan_paused=paused)
            )
            if not paused and new_plan["max_endpoints"] is not None:
                approved_eps = session.scalars(
                    select(ApiEndpoint)
                    .where(ApiEndpoint.application_id == cid, ApiEndpoint.status == "approved")
                    .order_by(ApiEndpoint.approved_at.asc(), ApiEndpoint.created_at.asc())
                ).all()
                for ep in approved_eps[new_plan["max_endpoints"]:]:
                    ep.status = "disabled"
                    ep.approved = False
                    ep.status_reason = f"Paused due to {new_plan['name']} {new_plan['max_endpoints']}-endpoint limit"
        session.flush()
        customer = account.to_dict()

    return {"customer": customer, "plan": new_plan}
