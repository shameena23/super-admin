"""Offline API security and payment contract tests."""
from contextlib import nullcontext
from datetime import timedelta
from unittest import TestCase
from unittest.mock import patch
from uuid import uuid4

from fastapi import FastAPI
from fastapi.testclient import TestClient

from . import lifecycle, models, plans, routes, entitlements
from .test_entitlements import Counters
from .test_lifecycle import terms


class Ledger(Counters):
    def __init__(self):
        super().__init__()
        self.payments = {}

    def insert(self, table, **row):
        if table == "billing_transactions":
            key = row["customer_id"], row["transaction_ref"]
            assert key not in self.payments
            self.payments[key] = row
        else:
            super().insert(table, **row)

    def one(self, sql, *args):
        if "FROM billing_transactions" in sql:
            assert "customer_id=%s" in sql
            return self.payments.get(args)
        if "FROM subscription_notifications" in sql and "WHERE customer_id=%s AND id=%s" in sql:
            return next((n for n in self.notices.values() if (n["customer_id"], n["id"]) == args), None)
        return super().one(sql, *args)

    def rows(self, sql, *args):
        if "FROM billing_transactions" in sql or "FROM subscription_notifications" in sql:
            assert "WHERE customer_id=%s" in sql
            source = self.payments if "billing_transactions" in sql else self.notices
            customer, limit, offset = args
            columns = sql.split(" FROM")[0][7:].split(",")
            return [{k:r.get(k) for k in columns} for r in source.values()
                    if r["customer_id"] == customer][offset:offset+limit]
        return super().rows(sql, *args)

    def run(self, sql, *args):
        if sql.startswith("UPDATE subscription_notifications"):
            assert "WHERE customer_id=%s AND id=%s" in sql
            when, customer, key = args
            for row in self.notices.values():
                if (row["customer_id"], row["id"]) == (customer, key):
                    row.setdefault("read_at", when)
                    return 1
            raise AssertionError("foreign notice")
        return super().run(sql, *args)


class BillingTests(TestCase):
    def setUp(self):
        self.store = Ledger()
        self.user = models.Principal(actor_id="owner", customer_id="CUSTOMER_001")
        self.plan = plans.publish(self.store, models.NewPlan(code="A", **terms(monthly_price=25)))
        self.data = dict(plan_id=self.plan["id"], plan_version=1, billing_cycle="monthly",
                         expected_revision=0, outcome="success", idempotency_key=str(uuid4()))
        self.enterContext(patch.object(routes, "transaction", return_value=nullcontext(self.store)))
        self.client = self.make_client(True)

    def make_client(self, enabled):
        app = FastAPI()
        app.include_router(routes.create_router(lambda: self.user, simulate_billing=enabled))
        return self.enterContext(TestClient(app))

    def pay(self, **overrides):
        return self.client.post("/api/billing/simulate", json={**self.data, **overrides})

    def test_sync_requires_admin_and_rejects_client_tier(self):
        path = "/api/admin/customers/CUSTOMER_001/sync-tier"
        self.assertEqual(self.client.post(path,json={"expected_revision":0}).status_code,403)
        self.user = models.Principal(actor_id="admin",platform_admin=True)
        self.assertEqual(self.client.post(path,json={"expected_revision":0,"plan_tier":"premium"}).status_code,422)
        self.assertFalse(self.store.accounts)

    def test_disabled_and_untrusted(self):
        self.assertEqual(self.make_client(False).post("/api/billing/simulate", json=self.data).status_code, 403)
        with self.assertRaises(ValueError):
            routes.create_router(verify_payment=lambda: True, simulate_billing=True)
        self.user = None
        self.assertEqual(self.pay().status_code, 401)
        self.user = models.Principal(actor_id="platform", platform_admin=True)
        self.assertEqual(self.pay().status_code, 403)
        self.assertFalse(self.store.payments)

    def test_forgery(self):
        for key in ("amount", "customer_id", "provider", "status", "card", "payment_ref"):
            self.assertEqual(self.pay(**{key:"invalid"}).status_code, 422)
        data = {k:v for k,v in self.data.items() if k not in ("outcome","idempotency_key")}
        response = self.client.post("/api/subscription/change-plan", json=dict(data, payment_ref="SIM-fake"))
        self.assertEqual(response.status_code, 402)
        self.assertFalse(self.store.accounts)

    def test_verified_once(self):
        first = self.pay()
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.json(), self.pay().json())
        self.assertEqual(self.pay(outcome="failure").status_code, 409)
        self.assertEqual(self.pay(idempotency_key=str(uuid4())).status_code, 409)
        self.assertEqual(len(self.store.events), 1)
        record, = self.client.get("/api/billing/history").json()
        self.assertEqual(float(record["amount"]), 25)
        self.assertTrue(record["invoice_ref"].startswith("SIM-INV-"))
        self.assertNotIn("idempotency_key", record)

    def test_declined(self):
        self.assertEqual(self.pay(outcome="failure").json()["status"], "failed")
        self.assertFalse(self.store.accounts)
        self.assertEqual(self.pay().status_code, 409)
        self.assertEqual(self.pay(idempotency_key=str(uuid4())).status_code, 200)
        self.assertEqual(self.pay(idempotency_key=str(uuid4()), expected_revision=1,
                                  outcome="failure").json()["status"], "failed")
        self.assertEqual(len(self.store.events), 1)

    def test_tenant_scope(self):
        self.pay()
        path = "/api/subscription/notifications"
        notice = self.client.get(path).json()[0]
        read = path + "/" + notice["id"] + "/read"
        owner = self.user
        self.user = models.Principal(actor_id="other", customer_id="CUSTOMER_002")
        self.assertEqual(self.client.get(path).json(), [])
        self.assertEqual(self.client.get("/api/billing/history").json(), [])
        self.assertEqual(self.client.patch(read).status_code, 404)
        self.user = owner
        self.assertFalse(self.client.get(path).json()[0]["read_at"])
        self.assertEqual(self.client.patch(read).status_code, 200)
        self.assertTrue(self.client.get(path).json()[0]["read_at"])

    def test_warning_dedup(self):
        self.pay()
        account = self.store.accounts[self.user.customer_id]
        account["period_end"] = lifecycle.now() + timedelta(days=1)
        for _ in range(2):
            entitlements._flag(self.store, account, terms(), {"ai_usage":8})
            rows = self.client.get("/api/subscription/notifications").json()
        for code in ("near_limit", "period_ending", "activated", "simulated_payment_verified"):
            self.assertEqual(sum(r["event_code"] == code for r in rows), 1)
