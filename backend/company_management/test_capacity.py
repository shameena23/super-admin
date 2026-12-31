"""In-memory integration of Company Management with the subscription engine."""
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch
import ssl

from fastapi import HTTPException
from subscriptions import lifecycle, models, plans
from subscriptions.test_entitlements import Counters
from subscriptions.test_lifecycle import terms
from . import capacity, main, service


class AccountStore(Counters):
    def one(self, sql, *args):
        if "SELECT a.owner_id AS customer_id" in sql:
            assert "WHERE a.id=%s FOR UPDATE" in sql
            if args[0] in ("A", "B"):
                return {"customer_id": "customer"}
            return None
        if "COUNT(*) AS total" in sql:
            assert args == ("customer",) and "employees e JOIN applications" in sql
            return {"total": 2}
        if "SELECT DATABASE()" in sql:
            return {"db":"super_admin_dev"}
        return super().one(sql, *args)


class CapacityIntegration(TestCase):
    def setUp(self):
        self.ledger = AccountStore()
        self.db = Mock(company="A", testing=False)
        conn = self.db.connection
        conn.db = "super_admin_dev"
        conn.get_autocommit.return_value = False
        conn._secure = conn.ctx.check_hostname = True
        conn.ctx.verify_mode = ssl.CERT_REQUIRED
        conn.cursor.return_value = Mock(__enter__=Mock(), __exit__=Mock(return_value=False))
        self.enterContext(patch.object(capacity, "Store", return_value=self.ledger))
        plan = plans.publish(self.ledger, models.NewPlan(code="P", **terms(max_employees=3)))
        lifecycle.start_trial(self.ledger, models.Principal(actor_id="owner",customer_id="customer"),
                              models.Trial(plan_id=plan["id"], plan_version=1))

    def test_shared_limit_and_release(self):
        self.assertTrue(capacity.seats(self.db, "check"))
        self.assertFalse(self.ledger.counters)
        self.assertEqual(capacity.seats(self.db, "allocate"), 3)
        self.db.company = "B"
        with self.assertRaises(HTTPException) as error:
            capacity.seats(self.db, "check")
        self.assertEqual(error.exception.detail, "EMPLOYEE_LIMIT_REACHED")
        service.remove_record(self.db, "employees", "e")
        self.db.remove.assert_called_with("employees", "id", "e")
        self.assertEqual(capacity.seats(self.db, "allocate"), 3)

    def test_accept_rechecks_before_insert(self):
        capacity.seats(self.db, "allocate")
        invite = SimpleNamespace(id="i", status="pending")
        with patch.object(service, "invitations", return_value=[invite]), self.assertRaises(HTTPException) as error:
            service.transition(self.db, "i", SimpleNamespace(name="Name"))
        self.assertEqual(error.exception.detail, "EMPLOYEE_LIMIT_REACHED")
        self.db.insert.assert_not_called()
        self.db.update.assert_not_called()

    def test_no_mail_at_capacity(self):
        capacity.seats(self.db, "allocate")
        request, tasks = Mock(), Mock()
        request.app.state.disposable = False
        with patch.object(main.mail, "app_url", return_value="https://example.test"), \
                patch.object(service, "invite"), patch.object(service, "resend"):
            for data in ("i", Mock()):
                with self.assertRaises(HTTPException) as error:
                    main.issue(self.db, data, tasks, request)
                self.assertEqual(error.exception.detail, "EMPLOYEE_LIMIT_REACHED")
        tasks.add_task.assert_not_called()

    def test_unmapped_company(self):
        self.db.company = "unlinked"
        with self.assertRaises(HTTPException) as error:
            capacity.seats(self.db, "allocate")
        self.assertEqual(error.exception.status_code, 403)
        self.assertFalse(self.ledger.counters)

    def test_missing_subscription(self):
        self.ledger.accounts.clear()
        with self.assertRaises(HTTPException) as error:
            capacity.seats(self.db, "allocate")
        self.assertEqual(error.exception.detail, "INVALID_SUBSCRIPTION")

    def test_missing_employee_does_not_release(self):
        self.db.run.return_value = []
        with self.assertRaises(HTTPException):
            service.remove_record(self.db, "employees", "missing")
        self.assertFalse(self.ledger.counters)

    def test_autocommit_rejected(self):
        self.db.connection.get_autocommit.return_value = True
        with self.assertRaises(HTTPException) as error:
            capacity.seats(self.db, "allocate")
        self.assertEqual(error.exception.status_code, 503)
