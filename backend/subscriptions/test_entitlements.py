"""In-memory contract tests. Never import application configuration or open sockets."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import nullcontext
from datetime import timedelta
from threading import RLock
from unittest import TestCase
from unittest.mock import patch

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient

from . import lifecycle, models, plans, routes
from .entitlements import Entitlements, INVENTORY_START
from .test_lifecycle import Fixture, terms


class Counters(Fixture):
    def __init__(self):
        super().__init__()
        self.counters = {}
        self.lock = RLock()

    def one(self, sql, *args):
        if "FROM customer_subscriptions " in sql:
            assert "FOR UPDATE" in sql
        return super().one(sql, *args)

    def insert(self, table, **row):
        if table == "subscription_usage":
            key = row["subscription_id"], row["metric"], row["period_start"]
            assert key not in self.counters
            self.counters[key] = row
        else:
            super().insert(table, **row)

    def rows(self, sql, *args):
        if "FROM subscription_usage " in sql:
            assert "FOR UPDATE" in sql
            sub, cycle, baseline = args
            return [row.copy() for (sid, metric, start), row in self.counters.items()
                    if sid == sub and start == (cycle if metric == "ai_usage" else baseline)]
        return super().rows(sql, *args)

    def run(self, sql, *args):
        if sql.startswith("UPDATE subscription_usage "):
            value, sub, customer, metric, start, expected = args
            counter = self.counters[sub, metric, start]
            if counter["customer_id"] != customer or counter["used_count"] != expected:
                return 0
            counter["used_count"] = value
            return 1
        if sql.startswith("UPDATE customer_subscriptions SET over_limit_since"):
            when, sub, customer = args
            assert self.accounts[customer]["id"] == sub
            self.accounts[customer]["over_limit_since"] = when
            return 1
        return super().run(sql, *args)


class EntitlementTests(TestCase):
    def setUp(self):
        self.store = Counters()
        self.user = models.Principal(actor_id="owner", customer_id="CUSTOMER_001")
        self.cid = self.user.customer_id
        self.plan = plans.publish(self.store, models.NewPlan(code="P", **terms(max_employees=3)))
        self.row = lifecycle.start_trial(self.store, self.user, models.Trial(
            plan_id=self.plan["id"], plan_version=1))
        self.engine = Entitlements(self.store, self.user,
            company_customer=lambda store, key: self.cid if key in ("A","B") else None,
            inventory=lambda store, customer, metric: 0)

    def denied(self, code, fn, *args, **kwargs):
        with self.assertRaises(HTTPException) as exc:
            fn(*args, **kwargs)
        self.assertEqual(exc.exception.detail, code)

    def test_company_capacity_includes_existing_inventory(self):
        self.engine.inventory = lambda *args: 2
        self.assertTrue(self.engine.check_company_limit(self.cid))
        self.assertEqual(self.engine.track_usage(self.cid,"companies"),3)
        self.denied("COMPANY_LIMIT_REACHED",self.engine.check_company_limit,self.cid)
        self.denied("COMPANY_LIMIT_REACHED",self.engine.track_usage,self.cid,"companies")
        self.assertEqual(self.engine.release_usage(self.cid,"companies"),2)

    def test_employee_pool_across_companies(self):
        self.engine.track_usage(self.cid,"employees",2,company_id="A")
        self.denied("EMPLOYEE_LIMIT_REACHED",self.engine.check_employee_limit,"B",2)
        self.engine.track_usage(self.cid,"employees",company_id="B")
        self.denied("EMPLOYEE_LIMIT_REACHED",self.engine.track_usage,self.cid,"employees",company_id="A")
        self.assertEqual(self.engine.usage()["metrics"]["employees"]["remaining"],0)

    def test_tenant_boundary(self):
        self.denied("UNAUTHORIZED_ACCESS",self.engine.check_employee_limit,"foreign")
        self.denied("UNAUTHORIZED_ACCESS",self.engine.track_usage,"other","companies")
        self.denied("UNAUTHORIZED_ACCESS",self.engine.track_usage,self.cid,"employees")
        self.denied("UNAUTHORIZED_ACCESS",self.engine.check_feature_access,"other","reports")
        self.assertFalse(self.store.counters)

    def test_missing_baseline(self):
        self.engine.inventory = None
        self.assertIsNone(self.engine.usage()["metrics"]["companies"]["used"])
        self.denied("USAGE_NOT_INITIALIZED",self.engine.track_usage,self.cid,"companies")

    def test_pinned_features(self):
        plans.publish(self.store,models.EditPlan(expected_version=1,**terms(advanced_features={})),self.plan["id"])
        self.assertTrue(self.engine.check_feature_access(self.cid,"reports"))
        self.denied("FEATURE_NOT_AVAILABLE",self.engine.check_feature_access,self.cid,"unknown")

    def test_invalid_and_expired(self):
        row = self.store.accounts[self.cid]
        row["status"] = "past_due"
        self.denied("PAYMENT_VERIFICATION_REQUIRED",self.engine.features)
        row["status"] = "cancelled"
        self.denied("INVALID_SUBSCRIPTION",self.engine.check_company_limit,self.cid)
        row.update(status="active",period_end=lifecycle.now()-timedelta(days=1))
        self.denied("SUBSCRIPTION_EXPIRED",self.engine.track_usage,self.cid,"ai_usage")

    def test_meter_limits_and_rollover(self):
        self.engine.track_usage(self.cid,"ai_usage",10)
        self.denied("AI_USAGE_LIMIT_REACHED",self.engine.track_usage,self.cid,"ai_usage")
        self.denied("INVALID_METRIC",self.engine.release_usage,self.cid,"ai_usage")
        self.store.accounts[self.cid]["period_start"] -= timedelta(days=1)
        self.assertEqual(self.engine.usage()["metrics"]["ai_usage"]["used"],0)

    def test_invalid_amounts(self):
        for amount in (-1,0,True,1.5):
            self.denied("INVALID_USAGE_AMOUNT",self.engine.track_usage,self.cid,"companies",amount)
        self.denied("INVALID_USAGE_AMOUNT",self.engine.release_usage,self.cid,"companies")
        self.denied("INVALID_METRIC",self.engine.track_usage,self.cid,"untrusted")

    def test_downgrade_and_recovery(self):
        self.engine.track_usage(self.cid,"companies",3)
        plans.publish(self.store,models.EditPlan(expected_version=1,**terms(
            max_companies=1,max_dashboards=0,max_api_endpoints=None)),self.plan["id"])
        result = lifecycle.change_plan(self.store,self.user,models.ChangePlan(
            plan_id=self.plan["id"],plan_version=2,billing_cycle="monthly",expected_revision=1))
        self.assertTrue(result["over_limit_since"])
        self.assertEqual(self.engine.usage()["over_limit"],["companies"])
        self.assertEqual(self.store.counters[self.row["id"],"companies",INVENTORY_START]["used_count"],3)
        self.denied("COMPANY_LIMIT_REACHED",self.engine.track_usage,self.cid,"companies")
        self.denied("DASHBOARD_LIMIT_REACHED",self.engine.track_usage,self.cid,"dashboards")
        self.assertEqual(self.engine.track_usage(self.cid,"api_endpoints",200),200)
        self.engine.release_usage(self.cid,"companies",2)
        self.assertIsNone(self.store.accounts[self.cid]["over_limit_since"])

    def test_serialized_allocations(self):
        def attempt(_):
            # Simulate the DB transaction lock, not a live TiDB concurrency test.
            with self.store.lock:
                try:
                    self.engine.track_usage(self.cid,"companies")
                    return True
                except HTTPException as err:
                    self.assertEqual(err.detail,"COMPANY_LIMIT_REACHED")
                    return False
        with ThreadPoolExecutor(max_workers=6) as pool:
            self.assertEqual(sum(pool.map(attempt,range(12))),3)

    def test_api(self):
        app = FastAPI()
        app.include_router(routes.create_router(lambda:self.user, inventory=lambda *args:1))
        with TestClient(app) as client, patch.object(routes,"transaction",return_value=nullcontext(self.store)):
            url = "/api/subscription/"
            self.assertEqual(client.get(url+"usage").json()["metrics"]["employees"]["used"],1)
            self.assertTrue(client.get(url+"features").json()["advanced_features"]["reports"])
            self.assertEqual(client.post(url+"usage").status_code,405)
            self.user = models.Principal(actor_id="platform",platform_admin=True)
            self.assertEqual(client.get(url+"features").status_code,403)
