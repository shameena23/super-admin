"""Transaction-bound, customer-wide usage. No connection or credentials at import."""
from datetime import datetime

from . import lifecycle
from .plans import reject, snapshot

# Inventory survives plan changes. Only AI consumption has a billing period.
INVENTORY_START = datetime(1970, 1, 1)
METRICS = {
    "companies": ("max_companies", "COMPANY_LIMIT_REACHED"),
    "employees": ("max_employees", "EMPLOYEE_LIMIT_REACHED"),
    "dashboards": ("max_dashboards", "DASHBOARD_LIMIT_REACHED"),
    "api_endpoints": ("max_api_endpoints", "API_ENDPOINT_LIMIT_REACHED"),
    "ai_usage": ("ai_usage_limit", "AI_USAGE_LIMIT_REACHED"),
}


def _active(row):
    if row["status"] == "expired":
        reject("SUBSCRIPTION_EXPIRED", 403)
    if row["status"] in ("pending", "past_due"):
        reject("PAYMENT_VERIFICATION_REQUIRED", 402)
    if row["status"] not in ("active", "trialing") or row["period_start"] > lifecycle.now():
        reject("INVALID_SUBSCRIPTION", 403)


def _validate(metric, amount):
    if metric not in METRICS:
        reject("INVALID_METRIC", 422)
    if type(amount) is not int or not 0 < amount < 2**64:
        reject("INVALID_USAGE_AMOUNT", 422)


def _counters(store, row):
    rows = store.rows(
        "SELECT metric, used_count, customer_id FROM subscription_usage "
        "WHERE subscription_id=%s AND ((metric='ai_usage' AND period_start=%s) "
        "OR (metric<>'ai_usage' AND period_start=%s)) FOR UPDATE",
        row["id"], row["period_start"], INVENTORY_START)
    if any(r["customer_id"] != row["customer_id"] for r in rows):
        reject("INVALID_SUBSCRIPTION")
    return {r["metric"]: r["used_count"] for r in rows}


def _flag(store, row, terms, counts):
    over = [metric for metric, (field, _) in METRICS.items()
            if terms[field] is not None and counts.get(metric, 0) > terms[field]]
    from .notifications import emit
    for metric, (field, _) in METRICS.items():
        limit = terms[field]
        used = counts.get(metric, 0)
        if metric in over:
            emit(store, row, "over_limit", metric)
        elif limit and used * 10 >= limit * 8:
            emit(store, row, "limit_reached" if used == limit else "near_limit", metric)
    previous = row.get("over_limit_since")
    if bool(previous) != bool(over):
        since = lifecycle.now() if over else None
        store.run("UPDATE customer_subscriptions SET over_limit_since=%s "
                  "WHERE id=%s AND customer_id=%s", since, row["id"], row["customer_id"])
        row["over_limit_since"] = since
    return over


def plan_changed(store, row, terms, inventory=None):
    """Caller already holds the subscription lock. Never remove inventory on downgrade."""
    counts = _counters(store, row)
    _baseline(store, row, counts, METRICS, inventory)
    return _flag(store, row, terms, counts)


def _baseline(store, row, counts, metrics, inventory):
    counts.setdefault("ai_usage", 0)
    for metric in metrics:
        if metric not in counts and inventory:
            value = inventory(store, row["customer_id"], metric)
            if value is not None:
                if type(value) is not int or not 0 <= value < 2**64:
                    reject("INVALID_USAGE_COUNT")
                counts[metric] = value


class Entitlements:
    """Use within one repository.transaction, including the protected business write."""

    def __init__(self, store, user, *, company_customer=None, inventory=None):
        self.store = store
        self.user = user
        self.company_customer = company_customer
        self.inventory = inventory

    def _load(self, customer_id, *, require_active=True):
        if not customer_id or customer_id != self.user.customer_id:
            reject("UNAUTHORIZED_ACCESS", 403)
        # Serializes allocation, release and plan changes, including first counter insert.
        row = lifecycle.current(self.store, self.user)
        if not row:
            reject("INVALID_SUBSCRIPTION", 404)
        if require_active:
            _active(row)
        terms = snapshot(self.store, row["plan_id"], row["plan_version"])
        return row, terms

    def _usage(self, row, metrics):
        stored = _counters(self.store, row)
        counts = stored.copy()
        _baseline(self.store, row, counts, metrics, self.inventory)
        return stored, counts

    def usage(self):
        row, terms = self._load(self.user.customer_id, require_active=False)
        _, counts = self._usage(row, METRICS)
        metrics = {}
        for metric, (field, _) in METRICS.items():
            limit, used = terms[field], counts.get(metric)
            known = used is not None
            metrics[metric] = {
                "used": used, "limit": limit, "available": known,
                "remaining": max(0, limit-used) if known and limit is not None else None,
                "over_limit": known and limit is not None and used > limit,
                "at_limit": known and limit is not None and used >= limit,
            }
        return {"status": row["status"], "period_start": row["period_start"],
                "period_end": row["period_end"], "metrics": metrics,
                "over_limit": [key for key, item in metrics.items() if item["over_limit"]]}

    def features(self):
        row, terms = self._load(self.user.customer_id)
        return {"status": row["status"], "template_tier": terms["template_tier"],
                "advanced_features": terms["advanced_features"],
                "limits": {field: terms[field] for field, _ in METRICS.values()}}

    def check_feature_access(self, customer_id, feature):
        _, terms = self._load(customer_id)
        if terms["advanced_features"].get(feature) is not True:
            reject("FEATURE_NOT_AVAILABLE", 403)
        return True

    def _check(self, customer_id, metric, amount, *, company_id=None, write=False, release=False):
        _validate(metric, amount)
        row, terms = self._load(customer_id, require_active=not release)
        if metric == "employees" or company_id is not None:
            if not company_id or not self.company_customer or (
                    self.company_customer(self.store, company_id) != customer_id):
                reject("UNAUTHORIZED_ACCESS", 403)
        stored, counts = self._usage(row, METRICS if write and row.get("over_limit_since") else [metric])
        if metric not in counts:
            reject("USAGE_NOT_INITIALIZED", 409)
        used = counts[metric]
        value = used - amount if release else used + amount
        field, code = METRICS[metric]
        if not release and terms[field] is not None and value > terms[field]:
            reject(code)
        if not 0 <= value < 2**64:
            reject("INVALID_USAGE_AMOUNT", 422)
        if not write:
            return True
        metered = metric == "ai_usage"
        start = row["period_start"] if metered else INVENTORY_START
        if metric in stored:
            changed = self.store.run(
                "UPDATE subscription_usage SET used_count=%s WHERE subscription_id=%s "
                "AND customer_id=%s AND metric=%s AND period_start=%s AND used_count=%s",
                value, row["id"], customer_id, metric, start, used)
            if changed != 1:
                reject("USAGE_CONFLICT")
        else:
            self.store.insert("subscription_usage", subscription_id=row["id"], customer_id=customer_id,
                              metric=metric, period_start=start, used_count=value,
                              period_end=row["period_end"] if metered else None)
        counts[metric] = value
        _flag(self.store, row, terms, counts)
        return value

    def check_company_limit(self, customer_id, amount=1):
        return self._check(customer_id, "companies", amount)

    def check_employee_limit(self, company_id, amount=1):
        return self._check(self.user.customer_id, "employees", amount, company_id=company_id)

    def track_usage(self, customer_id, metric, amount=1, *, company_id=None):
        return self._check(customer_id, metric, amount, company_id=company_id, write=True)

    def release_usage(self, customer_id, metric, amount=1, *, company_id=None):
        if metric == "ai_usage":
            reject("INVALID_METRIC", 422)
        return self._check(customer_id, metric, amount, company_id=company_id, write=True, release=True)
