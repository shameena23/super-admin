"""Stripe Checkout in test mode. Only signed, paid sessions can change a plan."""
import hashlib
import hmac
import json
import os
import time
from http.client import HTTPSConnection
from urllib.parse import urlencode, urlsplit
from uuid import uuid4
from . import lifecycle, models
from .plans import reject


def signed_event(raw, signature, secret):
    pairs = [v.strip().partition("=") for v in signature.split(",")]
    stamp = next((v for k, _, v in pairs if k == "t"), "")
    if not stamp.isascii() or not stamp.isdigit() or len(stamp)>12 or abs(time.time()-int(stamp))>300:
        reject("INVALID_SIGNATURE", 400)
    expected = hmac.new(secret.encode(), stamp.encode()+b"."+raw, hashlib.sha256).hexdigest()
    if not any(k=="v1" and v.isascii() and hmac.compare_digest(expected,v) for k,_,v in pairs):
        reject("INVALID_SIGNATURE", 400)
    try:
        event = json.loads(raw)
    except ValueError:
        reject("INVALID_EVENT", 400)
    if not isinstance(event,dict) or event.get("livemode") is not False:
        reject("INVALID_EVENT", 400)
    return event


def minor_units(amount, currency):
    if currency not in ("USD","EUR","INR","GBP") or amount<=0 or amount*100 != int(amount*100):
        reject("UNSUPPORTED_PRICE", 422)
    return int(amount*100)


def configured():
    key = os.getenv("STRIPE_TEST_SECRET_KEY", "")
    secret = os.getenv("STRIPE_TEST_WEBHOOK_SECRET", "")
    if not key and not secret:
        return None
    base = os.getenv("APP_URL","").rstrip("/")
    url = urlsplit(base)
    if (not key.startswith("sk_test_") or not secret.startswith("whsec_") or not url.hostname
            or url.username or url.query or url.fragment or url.scheme!="https"):
        raise ValueError("Incomplete Stripe test configuration")
    return key, secret, base


def checkout(store, user, data, config):
    key, _, base = config
    row = lifecycle.current(store,user)
    if (row["revision"] if row else 0) != data.expected_revision or data.payment_ref:
        reject("SUBSCRIPTION_CONFLICT")
    terms = lifecycle.target(store,data)
    if (row and row["status"]=="active" and not row["cancel_at_period_end"]
            and row["plan_id"]==data.plan_id and row["plan_version"]==data.plan_version
            and row["billing_cycle"]==data.billing_cycle):
        reject("PLAN_UNCHANGED")
    meta = dict(data.model_dump(exclude={"payment_ref"}), customer_id=user.customer_id)
    amount = terms[data.billing_cycle+"_price"]
    body = {"mode":"payment", "success_url":base+"/subscriptions/billing",
            "cancel_url":base+"/subscriptions/plans","line_items[0][quantity]":1,
            "line_items[0][price_data][currency]":terms["currency"].lower(),
            "line_items[0][price_data][unit_amount]":minor_units(amount,terms["currency"]),
            "line_items[0][price_data][product_data][name]":terms["display_name"],
            **{f"metadata[{k}]":v for k,v in meta.items()}}
    encoded = urlencode(body)
    conn = HTTPSConnection("api.stripe.com",timeout=8)
    try:
        conn.request("POST","/v1/checkout/sessions",encoded,
                     {"Authorization":"Bearer "+key,"Content-Type":"application/x-www-form-urlencoded",
                      "Idempotency-Key":hashlib.sha256(encoded.encode()).hexdigest()})
        response = conn.getresponse()
        if response.status!=200:
            reject("CHECKOUT_UNAVAILABLE",502)
        result=json.loads(response.read())
        if result.get("livemode") is not False or not result.get("url","").startswith("https://checkout.stripe.com/"):
            reject("INVALID_CHECKOUT",502)
        return {"url":result["url"]}
    finally:
        conn.close()


def settle(store, session, inventory):
    ref = session.get("id","")
    if (not ref.startswith("cs_test_") or session.get("mode")!="payment" or
            session.get("livemode") is not False or session.get("payment_status")!="paid"):
        reject("PAYMENT_VERIFICATION_REQUIRED",402)
    meta=session["metadata"]
    user=models.Principal(actor_id="stripe-test",customer_id=meta["customer_id"])
    data=models.ChangePlan(plan_id=meta["plan_id"],plan_version=int(meta["plan_version"]),
                           billing_cycle=meta["billing_cycle"],expected_revision=int(meta["expected_revision"]),
                           payment_ref=ref)
    lifecycle.current(store,user)
    if store.one("SELECT id FROM billing_transactions WHERE customer_id=%s AND provider='stripe_test' "
                 "AND transaction_ref=%s FOR UPDATE",user.customer_id,ref):
        return {"duplicate":True}

    def verify_payment(db, principal, request, amount, currency):
        return (principal==user and request==data and session.get("amount_total")==minor_units(amount,currency)
                and session.get("currency")==currency.lower())

    row=lifecycle.change_plan(store,user,data,verify_payment,inventory=inventory)
    terms=row["terms"]
    store.insert("billing_transactions",id=str(uuid4()),subscription_id=row["id"],customer_id=user.customer_id,
                 plan_id=data.plan_id,plan_version=data.plan_version,billing_cycle=data.billing_cycle,
                 provider="stripe_test",status="verified",amount=terms[data.billing_cycle+"_price"],
                 currency=terms["currency"],transaction_ref=ref,invoice_ref="TEST-"+uuid4().hex,
                 idempotency_key=hashlib.sha256(ref.encode()).hexdigest(),verified_at=lifecycle.now())
    return {"verified":True}
