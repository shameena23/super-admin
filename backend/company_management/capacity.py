"""Employee seats use the caller's transaction, never a second connection."""
from fastapi import HTTPException
from pymysql.cursors import DictCursor

from subscriptions.entitlements import Entitlements
from subscriptions.models import Principal
from subscriptions.repository import Store, validate_connection


def customer_for(store, company):
    row = store.one("SELECT a.owner_id AS customer_id FROM applications a JOIN customer_accounts c "
                    "ON c.id=a.owner_id WHERE a.id=%s FOR UPDATE", company)
    if not row or not row["customer_id"]:
        raise HTTPException(403, "UNAUTHORIZED_ACCESS")
    return row["customer_id"]


def inventory(store, customer_id, metric):
    if metric not in ("employees", "companies"):
        return None
    source = ("employees e JOIN applications a ON a.id=e.company_id" if metric == "employees"
              else "companies c JOIN applications a ON a.id=c.company_id")
    return store.one("SELECT COUNT(*) AS total FROM " + source + " WHERE a.owner_id=%s",
                     customer_id)["total"]


def apply(store, company, action):
    customer = customer_for(store, company)
    principal = Principal(actor_id=company, customer_id=customer)
    engine = Entitlements(store, principal, company_customer=customer_for, inventory=inventory)
    if action == "check":
        return engine.check_employee_limit(company)
    if action == "allocate":
        return engine.track_usage(customer, "employees", company_id=company)
    if action == "release":
        return engine.release_usage(customer, "employees", company_id=company)
    raise ValueError("Unknown seat action")


def seats(company_store, action):
    if company_store.testing is True:  # Disposable demo or isolated SQL integration test.
        ledger = getattr(company_store, "test_ledger", None)
        if ledger is not None:
            return apply(ledger, company_store.company, action)
        return
    conn = company_store.connection
    if conn.get_autocommit():
        raise HTTPException(503, "SUBSCRIPTION_STORE_UNAVAILABLE")
    with conn.cursor(DictCursor) as cursor:
        store = Store(cursor)
        validate_connection(conn, store)
        result = apply(store, company_store.company, action)
        if action == "allocate":
            company_store.seat_warning = threshold(store, company_store.company, result)
        return result


def threshold(store, company, used=None):
    customer = customer_for(store, company)
    usage = Entitlements(store, Principal(actor_id=company, customer_id=customer),
                         inventory=lambda s, cid, metric: inventory(s, cid, metric) if metric == "employees" else None).usage()["metrics"]["employees"]
    limit = usage["limit"]
    if not limit:
        return None
    for percent in (100, 80):
        if usage["used"] * 100 >= limit * percent and (used is None or (used-1)*100 < limit*percent):
            return str(percent) + "%"
    return None


def warning(company_store):
    with company_store.connection.cursor(DictCursor) as cursor:
        store = Store(cursor)
        validate_connection(company_store.connection, store)
        value = threshold(store, company_store.company)
        if not value:
            raise HTTPException(409, "Limit warning no longer applies")
        return value
