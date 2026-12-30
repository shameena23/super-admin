"""Isolated contract checks. No database, environment files or external services."""
from contextlib import nullcontext
from datetime import datetime
from unittest import TestCase
from unittest.mock import Mock, patch

from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from pydantic import ValidationError

from . import lifecycle as life, models as m, plans, routes, repository


def terms(**overrides):
    return dict(dict(name="Example", currency="INR", monthly_price=0, yearly_price=0,
                     trial_days=7, max_companies=3, max_employees=None, max_dashboards=4,
                     max_api_endpoints=8, ai_usage_limit=10, template_tier=None,
                     advanced_features={"reports":True}, is_active=True), **overrides)


class Fixture:
    def __init__(self):
        self.plans = {}
        self.versions = {}
        self.accounts = {}
        self.events = []
        self.notices = {}

    def insert(self, table, **row):
        if table == "subscription_notifications":
            self.notices[row["subscription_id"], row["deduplication_key"]] = row
        elif table == "subscription_plans":
            self.plans[row["id"]] = row
        elif table == "subscription_plan_versions":
            self.versions[row["plan_id"], row["version_no"]] = row
        elif table == "customer_subscriptions":
            self.accounts[row["customer_id"]] = row
        elif table == "subscription_history":
            self.events.append(row)
        else:
            raise AssertionError(table)

    def one(self, sql, *args):
        if "FROM subscription_notifications " in sql and "deduplication_key" in sql:
            return self.notices.get(args)
        if "FROM subscription_plans " in sql:
            return self.plans[args[0]].copy()
        if "FROM subscription_plan_versions " in sql:
            return self.versions[args].copy()
        if "FROM customer_subscriptions " in sql:
            row = self.accounts.get(args[0])
            return row and row.copy()
        raise AssertionError(sql)

    def rows(self, sql, *args):
        if "FROM subscription_usage " in sql:
            return []
        if "FROM subscription_history " in sql:
            customer, key, limit, offset = args
            return [e for e in reversed(self.events) if e["customer_id"] == customer
                    and e["subscription_id"] == key][offset:offset+limit]
        if "FROM subscription_plans " in sql:
            return [r for r in self.plans.values() if r["is_active"] or "WHERE" not in sql]
        raise AssertionError(sql)

    def run(self, sql, *args):
        if sql.startswith("UPDATE subscription_plans SET is_active=0"):
            self.plans[args[0]]["is_active"] = False
        elif sql.startswith("UPDATE subscription_plans "):
            self.plans[args[-1]].update(name=args[0],is_active=args[1],current_version=args[2])
        elif sql.startswith("UPDATE customer_subscriptions "):
            row = self.accounts[args[-2]]
            if (row["id"],row["revision"]) != (args[-3],args[-1]):
                return 0
            fields = sql.split(" SET ")[1].split(" WHERE ")[0].split(",")
            row.update({f.split("=")[0].strip("`"):v for f,v in zip(fields,args)})
        else:
            raise AssertionError(sql)
        return 1


class LifecycleTests(TestCase):
    def setUp(self):
        self.store = Fixture()
        self.user = m.Principal(actor_id="owner",customer_id="CUSTOMER_001")
        self.key = plans.publish(self.store,m.NewPlan(code="A",**terms()))["id"]
        self.trial = m.Trial(plan_id=self.key,plan_version=1)

    def start(self):
        return life.start_trial(self.store,self.user,self.trial)

    def change(self, **kw):
        values = dict(plan_id=self.key,plan_version=1,billing_cycle="monthly",expected_revision=0)
        return m.ChangePlan(**{**values,**kw})

    def test_trial_once_even_after_cancellation(self):
        self.assertEqual(self.start()["status"],"trialing")
        cancelled = life.cancel(self.store,self.user,m.Cancel(expected_revision=1,at_period_end=False))
        self.assertEqual(cancelled["status"],"cancelled")
        with self.assertRaises(HTTPException):
            self.start()

    def test_snapshot_and_archive(self):
        row = self.start()
        plans.publish(self.store,m.EditPlan(expected_version=1,**terms(max_companies=1)),self.key)
        self.assertEqual(life.view(self.store,row)["terms"]["max_companies"],3)
        plans.archive(self.store,self.key,2)
        self.assertEqual(plans.listing(self.store),[])
        self.assertEqual(len(plans.listing(self.store,admin=True)),1)
        self.assertEqual(life.view(self.store,row)["terms"]["version_no"],1)
        with self.assertRaises(HTTPException):
            life.change_plan(self.store,self.user,self.change(expected_revision=1,plan_version=2))

    def test_stale_plan_and_subscription(self):
        self.start()
        with self.assertRaises(HTTPException):
            life.change_plan(self.store,self.user,self.change())
        with self.assertRaises(HTTPException):
            plans.publish(self.store,m.EditPlan(expected_version=9,**terms()),self.key)
        self.assertEqual(len(self.store.events),1)

    def test_paid_change_requires_verified_reference(self):
        paid = plans.publish(self.store,m.NewPlan(code="B",**terms(monthly_price=25)))
        change = self.change(plan_id=paid["id"],payment_ref="untrusted")
        for verify in [None,Mock(return_value=False)]:
            with self.assertRaises(HTTPException) as error:
                life.change_plan(self.store,self.user,change,verify)
            self.assertEqual(error.exception.status_code,402)
            self.assertFalse(self.store.accounts)
        verified = Mock(return_value=True)
        self.assertEqual(life.change_plan(self.store,self.user,change,verified)["status"],"active")
        verified.assert_called_once_with(self.store,self.user,change,25,"INR")

    def test_lower_limits_preserve_subscription_and_history(self):
        row = self.start()
        plans.publish(self.store,m.EditPlan(expected_version=1,**terms(max_employees=5)),self.key)
        result = life.change_plan(self.store,self.user,self.change(plan_version=2,expected_revision=1))
        self.assertEqual(result["id"],row["id"])
        self.assertEqual(result["reduced_limits"],["max_employees"])
        self.assertEqual([e["revision"] for e in life.history(self.store,self.user,50,0)],[2,1])

    def test_scheduled_cancellation(self):
        row = self.start()
        life.cancel(self.store,self.user,m.Cancel(expected_revision=1))
        with patch.object(life,"now",return_value=row["period_end"]):
            self.assertEqual(life.current(self.store,self.user)["status"],"cancelled")
            self.assertEqual(life.current(self.store,self.user)["revision"],3)

    def test_expiration_and_calendar(self):
        row = self.start()
        with patch.object(life,"now",return_value=row["trial_ends_at"]):
            self.assertEqual(life.current(self.store,self.user)["status"],"expired")
        self.assertEqual(life.period_end(datetime(2024,1,31),"monthly"),datetime(2024,2,29))
        self.assertEqual(life.period_end(datetime(2024,2,29),"yearly"),datetime(2025,2,28))

    def test_cross_customer(self):
        self.start()
        other = m.Principal(actor_id="other",customer_id="CUSTOMER_002")
        self.assertIsNone(life.current(self.store,other))
        self.assertEqual(life.history(self.store,other,20,0),[])
        with self.assertRaises(HTTPException):
            life.cancel(self.store,other,m.Cancel(expected_revision=1))

    def test_invalid_terms(self):
        for overrides in [{"monthly_price":-1},{"max_employees":-1},{"ai_usage_limit":True}]:
            with self.assertRaises(ValidationError):
                m.NewPlan(code="P",**terms(**overrides))

    def test_api_authorization(self):
        app = FastAPI()
        app.include_router(routes.create_router(lambda:self.user))
        with TestClient(app) as client, patch.object(routes,"transaction",return_value=nullcontext(self.store)):
            self.assertEqual(client.get("/api/admin/plans").status_code,403)
            self.assertEqual(client.get("/api/plans").status_code,200)
            data = self.trial.model_dump()
            self.assertEqual(client.post("/api/subscription/trial",json={**data,"customer_id":"other"}).status_code,422)
            self.assertEqual(client.post("/api/subscription/trial",json=data).status_code,201)
            self.assertEqual(client.get("/api/subscription").json()["plan_id"],self.key)
            self.user = m.Principal(actor_id="admin",platform_admin=True)
            self.assertEqual(client.get("/api/subscription").status_code,403)
            self.assertEqual(client.get("/api/admin/plans").status_code,200)
            self.assertEqual(client.post("/api/admin/plans",json=dict(code="B",**terms())).status_code,201)

    def test_unbound_router_denies_access(self):
        app = FastAPI()
        app.include_router(routes.router)
        with TestClient(app) as client:
            self.assertEqual(client.get("/api/subscription").status_code,401)

    def test_free_activation_then_upgrade(self):
        first = life.change_plan(self.store,self.user,self.change())
        plans.publish(self.store,m.EditPlan(expected_version=1,**terms(max_companies=None)),self.key)
        upgraded = life.change_plan(self.store,self.user,self.change(expected_revision=1,plan_version=2))
        self.assertEqual(upgraded["id"],first["id"])
        self.assertIsNone(upgraded["terms"]["max_companies"])
        self.assertNotIn("warning",upgraded)

    def test_transaction_rollback(self):
        from unittest.mock import MagicMock
        import ssl
        conn = MagicMock(db=repository.DATABASE, _secure=True)
        conn.ctx.verify_mode = ssl.CERT_REQUIRED
        conn.ctx.check_hostname = True
        cursor = conn.cursor.return_value.__enter__.return_value
        cursor.fetchone.return_value = {"db":repository.DATABASE}
        with self.assertRaises(HTTPException):
            with repository.transaction(lambda:nullcontext(conn)):
                plans.reject("SUBSCRIPTION_CONFLICT")
        conn.rollback.assert_called_once()
        conn.commit.assert_not_called()
        conn.ctx.check_hostname = False
        with self.assertRaises(HTTPException):
            with repository.transaction(lambda:nullcontext(conn)):
                self.fail("Unverified TLS accepted")
