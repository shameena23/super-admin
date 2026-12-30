"""Opt-in sandbox checkout. Never accept client prices or payment evidence."""
from typing import Literal
from uuid import UUID, NAMESPACE_URL, uuid4, uuid5

from . import lifecycle, models as m
from .notifications import emit
from .plans import reject


class Checkout(m.Trial):
    expected_revision: m.Count
    billing_cycle: Literal["monthly", "yearly"]
    idempotency_key: UUID
    outcome: Literal["success", "failure"]


def simulate(store, user, data, inventory):
    current = lifecycle.current(store, user)
    key = str(data.idempotency_key)
    ref = "SIM-" + uuid5(NAMESPACE_URL, user.customer_id + ":" + key).hex
    success = data.outcome == "success"
    status = "verified" if success else "failed"
    fields = dict(plan_id=data.plan_id, plan_version=data.plan_version,
                  billing_cycle=data.billing_cycle, status=status)
    result = dict(status=status, transaction_ref=ref,
                  warning="Simulated payment succeeded." if success else
                          "Simulated payment failed. Your plan was not changed.")
    previous = store.one("SELECT plan_id,plan_version,billing_cycle,status,invoice_ref "
                         "FROM billing_transactions WHERE customer_id=%s AND provider='simulated' "
                         "AND transaction_ref=%s FOR UPDATE", user.customer_id, ref)
    if previous:
        if any(previous[k] != v for k, v in fields.items()):
            reject("SUBSCRIPTION_CONFLICT")
        return dict(result, invoice_ref=previous["invoice_ref"])
    if (current["revision"] if current else 0) != data.expected_revision:
        reject("SUBSCRIPTION_CONFLICT")
    terms = lifecycle.target(store, data)
    price = terms[data.billing_cycle + "_price"]
    if price <= 0:
        reject("INVALID_SUBSCRIPTION", 400)
    invoice = None
    if success:
        change = m.ChangePlan(**data.model_dump(exclude={"outcome", "idempotency_key"}), payment_ref=ref)

        def verify(db, principal, request, amount, currency):
            return (db is store and principal == user and request == change
                    and amount == price and currency == terms["currency"])

        current = lifecycle.change_plan(store, user, change, verify, inventory=inventory)
        invoice = "SIM-INV-" + uuid4().hex
        if current.get("warning"):
            result["warning"] += " " + current["warning"]
    # A declined first checkout has an attempt ID only. Never create entitlements for it.
    account = current or dict(id=str(uuid4()), customer_id=user.customer_id)
    store.insert("billing_transactions", id=str(uuid4()), subscription_id=account["id"],
                 customer_id=user.customer_id, amount=price, currency=terms["currency"],
                 provider="simulated", transaction_ref=ref, invoice_ref=invoice,
                 idempotency_key=key, verified_at=lifecycle.now() if success else None, **fields)
    emit(store, account, "simulated_payment_" + status, key=ref)
    return dict(result, invoice_ref=invoice)
