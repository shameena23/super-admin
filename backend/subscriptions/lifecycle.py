"""One current subscription and an append-only revision history per customer."""
from calendar import monthrange
from datetime import datetime, timedelta, timezone
from uuid import uuid4

from . import models as m
from .notifications import emit
from .plans import detail, reject, snapshot


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def period_end(start, cycle):
    index = start.month - 1 + (12 if cycle == "yearly" else 1)
    year, month = start.year + index // 12, index % 12 + 1
    return start.replace(year=year, month=month, day=min(start.day, monthrange(year, month)[1]))


def save(store, user, row, event, when):
    revision = row["revision"]
    row["revision"] += 1
    if revision == 0:
        store.insert("customer_subscriptions", **row)
    else:
        fields = ("plan_id","plan_version","status","billing_cycle","period_start","period_end",
                  "renews_at","cancel_at_period_end","cancelled_at","revision")
        assignments = ",".join(f"`{field}`=%s" for field in fields)
        changed = store.run(f"UPDATE customer_subscriptions SET {assignments} "
                            "WHERE id=%s AND customer_id=%s AND revision=%s",
                            *(row[k] for k in fields), row["id"], user.customer_id, revision)
        if changed != 1:
            reject("SUBSCRIPTION_CONFLICT")
    store.insert("subscription_history", id=str(uuid4()), subscription_id=row["id"],
                 customer_id=user.customer_id, actor_id=user.actor_id, event_type=event,
                 revision=row["revision"], plan_id=row["plan_id"], plan_version=row["plan_version"],
                 billing_cycle=row["billing_cycle"], status=row["status"], effective_at=when)
    if hasattr(store, "sync_tier"):
        store.sync_tier(row)
    emit(store, row, event)


def current(store, user):
    if not user.customer_id:
        reject("UNAUTHORIZED_ACCESS", 403)
    row = store.one("SELECT * FROM customer_subscriptions WHERE customer_id=%s FOR UPDATE",
                    user.customer_id)
    if row and row["customer_id"] != user.customer_id:
        reject("UNAUTHORIZED_ACCESS", 403)
    if (row and row["status"] in ("trialing","active","past_due") and row["period_end"]
            and row["period_end"] <= now()):
        cancelled = row["cancel_at_period_end"]
        row.update(status="cancelled" if cancelled else "expired", renews_at=None,
                   cancel_at_period_end=False)
        if cancelled:
            row["cancelled_at"] = row["period_end"]
        save(store, user, row, row["status"], row["period_end"])
    return row


def history(store, user, limit, offset):
    row = current(store, user)
    if not row:
        return []
    return store.rows("SELECT * FROM subscription_history WHERE customer_id=%s AND subscription_id=%s "
                      "ORDER BY revision DESC LIMIT %s OFFSET %s",
                      user.customer_id, row["id"], limit, offset)


def view(store, row):
    if not row:
        reject("INVALID_SUBSCRIPTION", 404)
    return {**row, "terms":snapshot(store, row["plan_id"], row["plan_version"])}


def target(store, data):
    plan = detail(store, data.plan_id, lock=True)
    if plan["current_version"] != data.plan_version:
        reject("PLAN_VERSION_CONFLICT")
    return plan["terms"]


def start_trial(store, user, data):
    if current(store, user):
        reject("TRIAL_ALREADY_USED")
    terms = target(store, data)
    if not terms["trial_days"]:
        reject("TRIAL_NOT_AVAILABLE")
    start = now()
    end = start + timedelta(days=terms["trial_days"])
    row = dict(id=str(uuid4()), customer_id=user.customer_id, plan_id=terms["plan_id"],
               plan_version=terms["version_no"], status="trialing", billing_cycle="trial",
               trial_started_at=start, trial_ends_at=end, period_start=start, period_end=end,
               renews_at=None, cancel_at_period_end=False, cancelled_at=None, revision=0)
    save(store, user, row, "trial_started", start)
    return view(store, row)


def change_plan(store, user, data, verify_payment=None, *, inventory=None):
    existing = current(store, user)
    if (existing["revision"] if existing else 0) != data.expected_revision:
        reject("SUBSCRIPTION_CONFLICT")
    terms = target(store, data)
    if (existing and existing["status"] == "active" and not existing["cancel_at_period_end"]
            and existing["plan_id"] == terms["plan_id"] and existing["plan_version"] == data.plan_version
            and existing["billing_cycle"] == data.billing_cycle):
        reject("PLAN_UNCHANGED")
    amount = terms[data.billing_cycle + "_price"]
    if amount < 0:
        reject("INVALID_SUBSCRIPTION")
    if amount and (not data.payment_ref or verify_payment is None or
                   verify_payment(store, user, data, amount, terms["currency"]) is not True):
        reject("PAYMENT_VERIFICATION_REQUIRED", 402)
    start = now()
    end = period_end(start, data.billing_cycle)
    row = existing or dict(id=str(uuid4()), customer_id=user.customer_id, revision=0)
    reduced = []
    if existing:
        old = snapshot(store, existing["plan_id"], existing["plan_version"])
        for key in ("max_companies","max_employees","max_dashboards","max_api_endpoints","ai_usage_limit"):
            if terms[key] is not None and (old[key] is None or old[key] > terms[key]):
                reduced.append(key)
    row.update(plan_id=terms["plan_id"], plan_version=terms["version_no"], status="active",
               billing_cycle=data.billing_cycle, period_start=start, period_end=end, renews_at=end,
               cancelled_at=None, cancel_at_period_end=False)
    save(store, user, row, "plan_changed" if existing else "activated", start)
    from .entitlements import plan_changed
    over = plan_changed(store, row, terms, inventory)
    result = view(store, row)
    result["over_limit"] = over
    if reduced:
        result["reduced_limits"] = reduced
        result["warning"] = "Lower limits apply. Existing records are preserved."
    if over:
        result["warning"] = "Usage exceeds the new limits. Additional capacity is blocked for affected metrics."
    return result


def cancel(store, user, data):
    row = current(store, user)
    if not row or row["status"] in ("cancelled","expired"):
        reject("INVALID_SUBSCRIPTION")
    if row["revision"] != data.expected_revision:
        reject("SUBSCRIPTION_CONFLICT")
    when = now()
    if data.at_period_end:
        if not row["period_end"] or row["cancel_at_period_end"]:
            reject("INVALID_SUBSCRIPTION")
        row.update(cancel_at_period_end=True, renews_at=None)
        event = "cancellation_scheduled"
    else:
        row.update(status="cancelled", cancelled_at=when, period_end=when,
                   renews_at=None, cancel_at_period_end=False)
        event = "cancelled"
    save(store, user, row, event, when)
    return view(store, row)


def apply_account_tier(store, user, expected_revision, *, inventory=None, verify_payment=None, payment_ref=None):
    """Trusted onboarding hook. External tier changes use the same payment and quota gates."""
    row = current(store, user)
    account = store.one("SELECT plan_tier FROM customer_accounts WHERE id=%s FOR UPDATE", user.customer_id)
    if not account:
        reject("UNAUTHORIZED_ACCESS", 403)
    if (row["revision"] if row else 0) != expected_revision:
        reject("SUBSCRIPTION_CONFLICT")
    if account["plan_tier"] == "free" and (not row or row["status"] in ("cancelled","expired")):
        return view(store, row) if row else None
    if row and row["status"] in ("active","trialing"):
        current_plan = store.one("SELECT code FROM subscription_plans WHERE id=%s", row["plan_id"])
        if current_plan["code"] == account["plan_tier"]:
            return view(store, row)
    if account["plan_tier"] == "free" and row:
        return cancel(store, user, m.Cancel(expected_revision=expected_revision, at_period_end=False))
    plan = store.one("SELECT id,current_version FROM subscription_plans WHERE code=%s AND is_active=1",
                     account["plan_tier"])
    if not plan:
        reject("PLAN_NOT_FOUND", 404)
    change = m.ChangePlan(plan_id=plan["id"], plan_version=plan["current_version"],
                          expected_revision=expected_revision, billing_cycle="monthly", payment_ref=payment_ref)
    return change_plan(store, user, change, verify_payment, inventory=inventory)
