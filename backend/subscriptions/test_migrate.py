from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock
import ssl

from .migrate import DATABASE, TABLES, migrate, plan


class MigrationTests(TestCase):
    def setUp(self):
        self.cursor = Mock()
        self.conn = Mock(db=DATABASE, _secure=True,
                         ctx=SimpleNamespace(verify_mode=ssl.CERT_REQUIRED, check_hostname=True))
        self.conn.cursor.return_value.__enter__ = Mock(return_value=self.cursor)
        self.conn.cursor.return_value.__exit__ = Mock(return_value=False)

    def test_offline_plan(self):
        self.assertEqual(tuple(plan()), TABLES)
        for sql in plan().values():
            self.assertIn("PRIMARY KEY", sql)
            self.assertNotIn("FOREIGN KEY", sql)
            self.assertNotIn("customer_id VARCHAR(36) NOT NULL", sql)

    def test_wrong_target_or_tls(self):
        self.conn.db = None
        with self.assertRaises(ValueError):
            migrate(self.conn, apply=True)
        self.conn.db = DATABASE
        self.conn.ctx.check_hostname = False
        with self.assertRaises(ValueError):
            migrate(self.conn, apply=True)
        self.conn.cursor.assert_not_called()

    def test_server_target_mismatch(self):
        self.cursor.fetchone.return_value = (None,)
        with self.assertRaises(ValueError):
            migrate(self.conn, apply=True)
        self.cursor.execute.assert_called_once_with("SELECT DATABASE()")

    def test_dry_run(self):
        self.cursor.fetchone.side_effect = [(DATABASE,), (0,), (1,)]
        self.cursor.fetchall.return_value = [("customer_accounts",), ("applications",)]
        report = migrate(self.conn)
        self.assertEqual(report["core"], {"customer_accounts":"empty","applications":"populated"})
        self.assertEqual(report["planned"], list(TABLES))
        self.assertTrue(all(c.args[0].startswith("SELECT") for c in self.cursor.execute.call_args_list))

    def test_missing_core_and_repeat(self):
        self.cursor.fetchone.return_value = (DATABASE,)
        existing = [(name,) for name in TABLES]
        columns = [(line.strip().split()[0],) for sql in plan().values()
                   for line in sql.splitlines() if line.startswith("  ")]
        self.cursor.fetchall.side_effect = [[], existing, existing, *([columns]*len(TABLES)), existing]
        report = migrate(self.conn, apply=True)
        self.assertEqual(set(report["core"].values()), {"missing"})
        self.assertEqual(report["created"], list(TABLES))
        self.assertEqual(migrate(self.conn, apply=True)["created"], [])
        ddl = [c.args[0] for c in self.cursor.execute.call_args_list if c.args[0].startswith("CREATE")]
        self.assertEqual(ddl, list(plan().values()))

    def test_colliding_table_stops_before_ddl(self):
        self.cursor.fetchone.return_value = (DATABASE,)
        self.cursor.fetchall.side_effect = [[("subscription_usage",)], [("id",)]]
        with self.assertRaises(ValueError):
            migrate(self.conn, apply=True)
        self.assertTrue(all(c.args[0].startswith("SELECT") for c in self.cursor.execute.call_args_list))
