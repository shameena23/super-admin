"""Customer inbox. Subscription writers hold the account lock."""
from datetime import timedelta
from uuid import uuid4


def emit(store, row, code, metric=None, *, key=None):
    key = key or f"{row['revision']}:{code}:{metric or ''}"
    if not store.one("SELECT id FROM subscription_notifications WHERE subscription_id=%s "
                     "AND deduplication_key=%s FOR UPDATE", row["id"], key):
        store.insert("subscription_notifications", id=str(uuid4()), customer_id=row["customer_id"],
                     subscription_id=row["id"], event_code=code, metric=metric, deduplication_key=key)


def inbox(store, user, limit, offset):
    from . import lifecycle
    row = lifecycle.current(store, user)
    if (row and row["status"] in ("active", "trialing") and row["period_end"]
            and row["period_end"] <= lifecycle.now() + timedelta(days=3)):
        emit(store, row, "trial_ending" if row["status"] == "trialing" else "period_ending")
    return store.rows("SELECT id,event_code,metric,created_at,read_at FROM subscription_notifications "
                      "WHERE customer_id=%s ORDER BY created_at DESC,id DESC LIMIT %s OFFSET %s",
                      user.customer_id, limit, offset)
