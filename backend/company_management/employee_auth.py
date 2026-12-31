"""Employee-only sessions. Admin routes continue to require auth.owner."""
import hmac
import secrets
from datetime import timedelta

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import Field, SecretStr

from . import auth, db, service
from .models import Contact

router = APIRouter(prefix="/api/employee")


class Credentials(Contact):
    company_id: str = Field(default="", max_length=36)
    company: str = Field(default="", max_length=120)
    password: SecretStr = Field(min_length=1, max_length=256)


def event_id(action, token):
    # Audit IDs are visible to admins. Only the random cookie is a credential.
    return auth.digest("employee:" + action + ":" + token)[:36]


def record(store, employee, action, token):
    store.insert("audit_logs", id=event_id(action, token), actor_id=employee,
                 employee_id=employee, resource="employee_auth", action=action,
                 operation_id="employee_auth."+action, status="success",
                 created_at=service.now())


@router.post("/login")
def login(data: Credentials, response: Response):
    auth.throttle()
    with auth.database() as store:
        return login_in_transaction(store, data, response)


def login_in_transaction(store, data, response):
    company = data.company.strip()
    rows = store.run(
        "SELECT e.*,c.name AS company_name FROM employees e JOIN companies c ON c.company_id=e.company_id "
        "JOIN company_settings cs ON cs.company_id=e.company_id AND cs.company_status='active' "
        "WHERE e.email=%s AND (%s='' OR c.name=%s) AND (%s='' OR e.company_id=%s) "
        "AND e.status='active' AND e.salt IS NOT NULL",
        data.email, company, company, data.company_id, data.company_id)
    password = data.password.get_secret_value()
    if not rows:
        auth.derive(password, bytes(16))
    matches = [r for r in rows if r["password_hash"] and hmac.compare_digest(
        auth.derive(password, r["salt"]), r["password_hash"])]
    if not matches:
        raise HTTPException(401, "Invalid credentials or company")
    if len(matches) > 1:
        return {"companies":[{"id":r["company_id"],"name":r["company_name"]} for r in matches]}
    row = matches[0]
    store.company = row["company_id"]
    token = "emp_" + secrets.token_urlsafe(32)
    record(store, row["id"], "login", token)
    # Replace any browser admin cookie rather than carrying two roles.
    response.set_cookie(auth.cookie(), token, httponly=True, secure=db.production(),
                        samesite="strict", max_age=auth.TTL)
    return {"expires_in": auth.TTL}


def identity(store, token):
    # A login event authorizes one short-lived session until its matching
    # logout event. Missing events fail closed. Never cache status or grants.
    rows = store.run(
        "SELECT e.id,e.company_id,e.name,c.name AS company FROM audit_logs a "
        "JOIN employees e ON e.company_id=a.company_id AND e.id=a.employee_id "
        "JOIN companies c ON c.company_id=e.company_id "
        "JOIN company_settings cs ON cs.company_id=e.company_id AND cs.company_status='active' "
        "WHERE a.id=%s AND a.operation_id='employee_auth.login' AND a.status='success' "
        "AND a.created_at>%s AND e.status='active' "
        "AND NOT EXISTS (SELECT 1 FROM audit_logs WHERE id=%s)",
        event_id("login", token), service.now()-timedelta(seconds=auth.TTL),
        event_id("logout", token))
    if not rows:
        raise HTTPException(401, "Employee sign in required")
    store.company = rows[0]["company_id"]
    return rows[0]


def session(request):
    token = auth.session_token(request)
    if not token.startswith("emp_"):
        raise HTTPException(401, "Employee sign in required")
    return token


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response):
    token = session(request)
    with auth.database() as store:
        row = identity(store, token)
        record(store, row["id"], "logout", token)
    auth.forget(response)


def authorized_profile(request, operation=None):
    token = session(request)
    with auth.database() as store:
        row = identity(store, token)
        employee = service.find(service.employees(store, row["id"]), row["id"])
        if operation is not None and operation not in employee.effective_operation_ids:
            raise HTTPException(403, "Operation not assigned")
        return {"name": row["name"], "company": row["company"],
                "operations": employee.effective_operation_ids}


@router.get("/dashboard")
def dashboard(request: Request):
    return authorized_profile(request)


@router.get("/operations/{operation:path}")
def operation_access(operation: str, request: Request):
    authorized_profile(request, operation)
    return {"operation": operation, "allowed": True}
