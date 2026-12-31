"""Run the shared development scenario on a real, transient relational database offline."""
import json
import re
import sqlite3
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch
from contextlib import nullcontext
from fastapi import FastAPI
from fastapi.testclient import TestClient
from subscriptions import routes
from subscriptions import lifecycle, models, migrate as subscription_schema, repository
from . import db, integration_checks, migrate


class SQLiteLedger(repository.Store):
    def run(self, sql, *args):
        if "information_schema.columns" in sql:
            sql = "SELECT 1"
        sql = sql.replace("%s","?").replace(" FOR UPDATE","")
        self.cursor.execute(sql, tuple(str(v) if isinstance(v, Decimal) else v for v in args))
        return self.cursor.rowcount

    def one(self, sql, *args):
        row = super().one(sql,*args)
        if row is None:
            return None
        data = dict(row)
        for k in ("period_start","period_end","trial_started_at","trial_ends_at"):
            if data.get(k):
                data[k]=datetime.fromisoformat(data[k])
        if "advanced_features" in data and isinstance(data["advanced_features"],dict):
            data["advanced_features"]=json.dumps(data["advanced_features"])
        return data


class SQLFlow(TestCase):
    def test_invite_login_release_and_billing(self):
        conn=sqlite3.connect(":memory:", check_same_thread=False)  # Serialized TestClient requests use a worker thread.
        self.addCleanup(conn.close)
        conn.row_factory=sqlite3.Row
        for file in ("schema.sql","seed.sql"):
            sql=Path(__file__).with_name(file).read_text().split("USE super_admin_dev;")[1]
            conn.executescript(sql.replace(" ON UPDATE CURRENT_TIMESTAMP","").replace("INSERT IGNORE","INSERT OR IGNORE"))
        for statement in migrate.additions():
            conn.execute(statement.replace("ADD COLUMN IF NOT EXISTS","ADD COLUMN"))
        for ddl in subscription_schema.plan().values():
            sql=ddl.replace(chr(96)+"super_admin_dev"+chr(96)+".","")
            sql=sql.replace(" ON UPDATE CURRENT_TIMESTAMP(6)","").replace("CURRENT_TIMESTAMP(6)","CURRENT_TIMESTAMP")
            sql=re.sub(r"ENUM\([^)]+\)", "TEXT",sql)
            sql=re.sub(r",\s*KEY \w+ \([^)]+\)", "", sql)
            sql=re.sub(r"UNIQUE KEY \w+", "UNIQUE",sql)
            conn.execute(sql)
        conn.executescript("""
        CREATE TABLE customer_accounts(id TEXT PRIMARY KEY, plan_tier TEXT);
        CREATE TABLE applications(id TEXT PRIMARY KEY,owner_id TEXT);
        INSERT INTO customer_accounts VALUES('owner','free');
        INSERT INTO applications VALUES('demo','owner');
        """)
        store=db.Store(conn,"demo",testing=True)
        store.test_ledger=SQLiteLedger(conn.cursor())
        with conn:
            integration_checks.scenario(store,store.test_ledger,"offline@example.com")
        user=models.Principal(actor_id="integration",customer_id="owner")
        self.assertEqual(lifecycle.apply_account_tier(store.test_ledger,user,3)["revision"],3)
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM employees").fetchone()[0],0)
        self.assertEqual(conn.execute("SELECT plan_tier FROM customer_accounts").fetchone()[0],
                         conn.execute("SELECT code FROM subscription_plans WHERE id=(SELECT plan_id FROM customer_subscriptions)").fetchone()[0])
        conn.execute("UPDATE customer_accounts SET plan_tier='free' WHERE id='owner'")
        app = FastAPI()
        app.include_router(routes.create_router(lambda: models.Principal(actor_id="operator", platform_admin=True)))
        endpoint = "/api/admin/customers/owner/sync-tier"
        with patch.object(routes,"transaction",return_value=nullcontext(store.test_ledger)), TestClient(app) as client:
            self.assertEqual(client.post(endpoint,json={"expected_revision":2}).status_code,409)
            response = client.post(endpoint,json={"expected_revision":3})
            self.assertEqual(response.status_code,200)
            self.assertEqual(response.json()["subscription"]["status"],"cancelled")
            again = client.post(endpoint,json={"expected_revision":4})
            self.assertEqual(again.json()["subscription"]["revision"],4)
            self.assertEqual(conn.execute("SELECT plan_tier FROM customer_accounts").fetchone()[0],"free")
