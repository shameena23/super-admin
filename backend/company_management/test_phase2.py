"""Company v2 contract tests with stub stores; no database or network required."""
from contextlib import nullcontext
from datetime import date, datetime
from unittest import TestCase
from unittest.mock import Mock, patch

from fastapi import HTTPException, Response
from pydantic import ValidationError

from . import audit, auth, employee_auth, main, models as m, service


class CompanyPhaseTwo(TestCase):
    def setUp(self):
        self.store = Mock(company="tenant-a", testing=False)
        self.store.run.return_value = []
        self.store.rows.return_value = []

    def test_roles_and_limits(self):
        self.assertEqual(m.GroupInput(name="Team",permissions={}).role_type, "department_member")
        with self.assertRaises(ValidationError):
            m.Invite(email="user@example.com", groups=[], role_type="owner")
        with self.assertRaises(ValidationError):
            m.BulkEmployees(employee_ids=["e","e"],status="active")
        with self.assertRaises(ValidationError):
            m.Settings(name="A",email="a@example.com",date_format="ISO",logo="",address="",
                       description="",invite_days=0)

    def test_foreign_employee_aborts_before_write(self):
        self.store.one.side_effect = [{"id":"e","status":"active"},HTTPException(404)]
        with self.assertRaises(HTTPException):
            service.bulk_employees(self.store,m.BulkEmployees(employee_ids=["e","foreign"],status="suspended"))
        self.store.update.assert_not_called()

    def test_foreign_group_blocked(self):
        with self.assertRaises(HTTPException):
            service.bulk_employees(self.store,m.BulkEmployees(employee_ids=["e"],group_ids=["foreign"]))
        self.store.insert.assert_not_called()

    def test_bulk_is_additive(self):
        self.store.one.return_value = {"id":"e","status":"active"}
        self.store.rows.side_effect = lambda table,**kw: {
            "groups":[{"id":"old"},{"id":"new"}],"employee_groups":[{"group_id":"old"}]}[table]
        with patch.object(service,"record"):
            service.bulk_employees(self.store,m.BulkEmployees(
                employee_ids=["e"],status="suspended",group_ids=["old","new"]))
        self.store.insert.assert_called_once_with("employee_groups",employee_id="e",group_id="new")
        self.store.update.assert_called_once_with("employees","e",status="suspended")
        self.store.remove.assert_not_called()

    def test_suspended_denied_even_for_owner(self):
        self.store._catalog = {"items":["read"]}
        self.store.rows.side_effect = lambda table,**kw: [{"id":"e","email":"a@example.com",
            "name":"A","is_owner":True,"restricted":0,"status":"suspended",
            "created_at":datetime.now()}] if table=="employees" else []
        self.assertEqual(service.employees(self.store)[0].effective,{})

    def test_audit_range_is_inclusive_and_scoped(self):
        audit.events(self.store,"e","","assign","success",None,50,0,date(2026,2,1),date(2026,2,28))
        sql,*args=self.store.run.call_args.args
        self.assertIn("company_id=%s",sql)
        self.assertEqual(args,["tenant-a","e","assign","success","2026-02-01","2026-03-01",50,0])
        with self.assertRaises(HTTPException):
            main.monitoring(self.store,day=None,start=date(2026,2,2),end=date(2026,2,1))

    def test_preview_uses_only_digest(self):
        token=auth.Token(token="x"*43)
        with patch.object(auth,"database",return_value=nullcontext(self.store)):
            with self.assertRaises(HTTPException):
                main.invitation_info(token)
            self.store.run.return_value=[{"company_name":"A"}]
            self.assertEqual(main.invitation_info(token),{"company_name":"A"})
        sql,digest,_=self.store.run.call_args.args
        self.assertIn("expires_at>",sql)
        self.assertEqual(digest,auth.digest("x"*43))
        self.store.update.assert_not_called()

    def test_resend_rotates_secret_and_expiry(self):
        inv=Mock(id="i",email="a@example.com",status="expired",groups=[])
        self.store.rows.side_effect=lambda table,**kw: [{"invite_days":12}] if table=="company_settings" else []
        with patch.object(service,"invitations",return_value=[inv]), patch.object(service,"now",return_value=datetime(2026,1,1)):
            service.resend(self.store,"i","new-digest")
            fields=self.store.update.call_args.kwargs
            self.assertEqual(fields["expires_at"],datetime(2026,1,13))
            self.assertEqual(fields["invite_token_hash"],"new-digest")
            inv.status="accepted"
            with self.assertRaises(HTTPException):
                service.resend(self.store,"i","other")
            inv.status="expired"
            self.store.rows.side_effect=lambda table,**kw: [{"id":"other"}] if table=="invitations" else []
            with self.assertRaises(HTTPException):
                service.resend(self.store,"i","other")

    def test_login_lists_only_verified_companies(self):
        self.store.run.return_value=[dict(company_id=i,company_name=i,salt=b"s",password_hash=h)
                                     for i,h in [("a",b"ok"),("b",b"ok"),("c",b"no")]]
        with patch.object(auth,"database",return_value=nullcontext(self.store)), patch.object(auth,"throttle"), patch.object(auth,"derive",return_value=b"ok"):
            response=Response()
            result=employee_auth.login(employee_auth.Credentials(email="user@example.com",password="fixture"),response)
        self.assertEqual([c["id"] for c in result["companies"]],["a","b"])
        self.assertNotIn("set-cookie",response.headers)

    def test_disabled_notifications(self):
        with patch.object(service,"settings",return_value=Mock(notifications_enabled=False)):
            self.assertEqual(main.notifications(self.store),[])
        self.store.run.assert_not_called()
