"""Mount the factory from the platform after binding trusted dependencies."""
from datetime import date, timedelta
from fastapi import Request, APIRouter, Depends, HTTPException, Query

from . import stripe_test, billing, notifications, lifecycle, models as m, plans
from .repository import transaction
from .entitlements import Entitlements


def unavailable():
    raise HTTPException(401, "UNAUTHORIZED_ACCESS")


def create_router(identity=unavailable, connect=None, verify_payment=None, *, inventory=None, simulate_billing=False):
    stripe_config = stripe_test.configured()
    if stripe_config:
        simulate_billing = False
        if verify_payment:
            raise ValueError("Only one payment provider is allowed")
    if simulate_billing and verify_payment is not None:
        raise ValueError("Cannot mix simulated and verified checkout")
    router = APIRouter(prefix="/api", tags=["Subscriptions"])

    def principal(user=Depends(identity)):
        if not isinstance(user, m.Principal):
            raise HTTPException(401, "UNAUTHORIZED_ACCESS")
        return user

    def admin(user=Depends(principal)):
        if not user.platform_admin:
            raise HTTPException(403, "UNAUTHORIZED_ACCESS")
        return user

    def customer(user=Depends(principal)):
        if not user.customer_id:
            raise HTTPException(403, "UNAUTHORIZED_ACCESS")
        return user

    @router.post("/admin/customers/{customer_id}/sync-tier")
    def sync_tier(customer_id: m.Identifier, data: m.TierSync, actor=Depends(admin)):
        # Only import the account's stored tier. The caller cannot supply plan terms.
        user = m.Principal(actor_id=actor.actor_id, customer_id=customer_id)
        with transaction(connect) as store:
            result = lifecycle.apply_account_tier(
                store, user, data.expected_revision, inventory=inventory,
                verify_payment=verify_payment, payment_ref=data.payment_ref)
            return {"subscription": result}

    @router.get("/billing/provider")
    def provider(user=Depends(customer)):
        return {"mode": "stripe_test" if stripe_config else "simulated" if simulate_billing is True else "disabled"}

    if stripe_config:
        @router.post("/billing/checkout")
        def payment(data: m.ChangePlan, user=Depends(customer)):
            with transaction(connect) as store:
                return stripe_test.checkout(store, user, data, stripe_config)

        @router.post("/billing/stripe/webhook")
        async def webhook(request: Request):
            raw = await request.body()
            event = stripe_test.signed_event(raw, request.headers.get("stripe-signature",""), stripe_config[1])
            if event.get("type") not in ("checkout.session.completed","checkout.session.async_payment_succeeded"):
                return {"ignored": True}
            with transaction(connect) as store:
                return stripe_test.settle(store, event["data"]["object"], inventory)

    @router.post("/billing/simulate")
    def checkout(data: billing.Checkout, user=Depends(customer)):
        if simulate_billing is not True:
            raise HTTPException(403, "UNAUTHORIZED_ACCESS")
        with transaction(connect) as store:
            return billing.simulate(store, user, data, inventory)

    @router.get("/billing/history")
    def transactions(start: date | None = None, end: date | None = Query(None, lt=date.max),
                     limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
                     user=Depends(customer)):
        with transaction(connect) as store:
            if start and end and start > end:
                raise HTTPException(422, "INVALID_DATE_RANGE")
            where, args = "", []
            if start:
                where += "AND created_at >= %s "
                args.append(start)
            if end:
                where += "AND created_at < %s "
                args.append(end + timedelta(days=1))
            return store.rows("SELECT id,plan_id,plan_version,created_at,amount,currency,billing_cycle,status,provider,"
                              "transaction_ref,invoice_ref FROM billing_transactions WHERE customer_id=%s "
                              + where + "ORDER BY created_at DESC,id DESC LIMIT %s OFFSET %s",
                              user.customer_id, *args, limit, offset)

    @router.get("/billing/invoices/{transaction_id}")
    def invoice(transaction_id: m.Identifier, user=Depends(customer)):
        with transaction(connect) as store:
            return billing.invoice(store, user, transaction_id)

    @router.get("/subscription/notifications")
    def inbox(limit: int = Query(50, ge=1, le=100), offset: int = Query(0, ge=0),
              user=Depends(customer)):
        with transaction(connect) as store:
            return notifications.inbox(store, user, limit, offset)

    @router.patch("/subscription/notifications/{notice_id}/read")
    def mark_read(notice_id: m.Identifier, user=Depends(customer)):
        with transaction(connect) as store:
            if not store.one("SELECT id FROM subscription_notifications WHERE customer_id=%s AND id=%s "
                             "FOR UPDATE", user.customer_id, notice_id):
                raise HTTPException(404, "NOTIFICATION_NOT_FOUND")
            store.run("UPDATE subscription_notifications SET read_at=COALESCE(read_at,%s) "
                      "WHERE customer_id=%s AND id=%s", lifecycle.now(), user.customer_id, notice_id)
            return {"read": True}

    @router.get("/plans")
    def available(user=Depends(principal)):
        with transaction(connect) as store:
            return plans.listing(store)

    @router.get("/plans/{plan_id}")
    def available_plan(plan_id: m.Identifier, user=Depends(principal)):
        with transaction(connect) as store:
            return plans.detail(store, plan_id)

    management = APIRouter(prefix="/admin/plans", dependencies=[Depends(admin)])

    @management.get("")
    def all_plans():
        with transaction(connect) as store:
            return plans.listing(store, admin=True)

    @management.get("/{plan_id}")
    def get_plan(plan_id: m.Identifier):
        with transaction(connect) as store:
            return plans.detail(store, plan_id, admin=True)

    @management.post("", status_code=201)
    def create_plan(data: m.NewPlan):
        with transaction(connect) as store:
            return plans.publish(store, data)

    @management.put("/{plan_id}")
    def edit_plan(plan_id: m.Identifier, data: m.EditPlan):
        with transaction(connect) as store:
            return plans.publish(store, data, plan_id)

    @management.delete("/{plan_id}")
    def deactivate(plan_id: m.Identifier, expected_version: int = Query(ge=1)):
        with transaction(connect) as store:
            return plans.archive(store, plan_id, expected_version)

    router.include_router(management)

    @router.get("/subscription")
    def subscription(user=Depends(customer)):
        with transaction(connect) as store:
            return lifecycle.view(store, lifecycle.current(store, user))

    @router.get("/subscription/usage")
    def usage(user=Depends(customer)):
        with transaction(connect) as store:
            return Entitlements(store, user, inventory=inventory).usage()

    @router.get("/subscription/features")
    def features(user=Depends(customer)):
        with transaction(connect) as store:
            return Entitlements(store, user).features()

    @router.get("/subscription/history")
    def history(user=Depends(customer), limit: int = Query(50, ge=1, le=200),
                offset: int = Query(0, ge=0)):
        with transaction(connect) as store:
            return lifecycle.history(store, user, limit, offset)

    @router.post("/subscription/trial", status_code=201)
    def trial(data: m.Trial, user=Depends(customer)):
        with transaction(connect) as store:
            return lifecycle.start_trial(store, user, data)

    @router.post("/subscription/change-plan")
    def change_plan(data: m.ChangePlan, user=Depends(customer)):
        with transaction(connect) as store:
            return lifecycle.change_plan(store, user, data, verify_payment, inventory=inventory)

    @router.post("/subscription/cancel")
    def cancel(data: m.Cancel, user=Depends(customer)):
        with transaction(connect) as store:
            return lifecycle.cancel(store, user, data)

    return router


router = create_router()
