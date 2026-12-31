"""Rollback-only TiDB integration checks. The caller provides a dedicated verified dev connection."""
import secrets
from uuid import uuid4
from email import policy
from email.parser import BytesParser
from urllib.parse import parse_qs
from fastapi import BackgroundTasks, Response
from subscriptions import billing, lifecycle, plans, models as sub, repository
from . import auth, capacity, db, employee_auth, mail, main, models, service


def received_token(link, base, digest):
    prefix = base.rstrip("/") + "/#/accept-invite?token="
    if not link.startswith(prefix):
        raise ValueError("Unexpected invitation origin or path")
    token = link[len(prefix):]
    if not secrets.compare_digest(auth.digest(token), digest):
        raise ValueError("Received link does not match this invitation")
    return token


def scenario(store, ledger, email, *, send=False, receive_link=None):
    customer = capacity.customer_for(ledger, store.company)
    user = sub.Principal(actor_id="integration", customer_id=customer)
    if lifecycle.current(ledger, user) or store.rows("employees", email=email):
        raise ValueError("A dedicated unsubscribed fixture and unused recipient are required")
    initial = capacity.inventory(ledger, customer, "employees")

    def plan(price, limit):
        return plans.publish(ledger, sub.NewPlan(
            code="test_"+uuid4().hex, name="Integration", currency="INR",
            monthly_price=price, yearly_price=0, trial_days=7, max_companies=None,
            max_employees=limit, max_dashboards=None, max_api_endpoints=None, ai_usage_limit=None,
            template_tier=None, advanced_features={}, is_active=True))["id"]

    basic, paid = plan(0, initial+1), plan(25, initial+5)
    lifecycle.start_trial(ledger, user, sub.Trial(plan_id=basic, plan_version=1))
    token, password = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
    invite = service.invite(store, models.Invite(email=email, groups=[]), auth.digest(token))
    assert capacity.seats(store, "check")
    company = store.one("companies")["name"]
    reply = store.one("company_settings")["email"]
    parts = mail.template("https://example.invalid","accept-invite",token,company)
    message = mail.multipart("test@example.com", email, *parts, reply)
    parsed = BytesParser(policy=policy.default).parsebytes(message.as_bytes())
    assert parsed.get_body(("html",)) and parsed["Reply-To"]
    if send:
        if not callable(receive_link):
            raise ValueError("A private inbox link reader is required before sending")
        if not mail.deliver(email,token,"accept-invite",company=company,reply=reply):
            raise RuntimeError("SMTP delivery failed")
        raw = received_token(receive_link().strip(), mail.app_url(), auth.digest(token))
    else:
        raw = parse_qs(parsed.get_body(("plain",)).get_content().split("?")[-1].splitlines()[0])["token"][0]
    data = main.AcceptInvite(token=raw, full_name="Integration", password=password)
    main.accept_in_transaction(store, data, data.full_name, BackgroundTasks())
    assert store.one("invitations", id=invite.id)["status"] == "accepted"
    assert ledger.one("SELECT used_count FROM subscription_usage WHERE customer_id=%s AND metric='employees'",
                      customer)["used_count"] == initial+1
    login = employee_auth.Credentials(email=email, company_id=store.company, password=password)
    response = Response()
    employee_auth.login_in_transaction(store, login, response)
    assert "set-cookie" in response.headers
    service.remove_record(store,"employees",store.one("employees",email=email)["id"])
    assert ledger.one("SELECT used_count FROM subscription_usage WHERE customer_id=%s AND metric='employees'",
                      customer)["used_count"] == initial
    result = billing.simulate(ledger,user,billing.Checkout(plan_id=paid,plan_version=1,
        expected_revision=1,billing_cycle="monthly",idempotency_key=uuid4(),outcome="success"),capacity.inventory)
    row = ledger.one("SELECT id FROM billing_transactions WHERE customer_id=%s AND invoice_ref=%s",
                     customer,result["invoice_ref"])
    invoice = billing.invoice(ledger,user,row["id"])
    assert invoice["amount"] == 25 and invoice["companies"]
    changed = lifecycle.change_plan(ledger,user,sub.ChangePlan(plan_id=basic,plan_version=1,
        billing_cycle="monthly",expected_revision=2),inventory=capacity.inventory)
    assert changed["plan_id"] == basic and changed["revision"] == 3
    return basic


def run_development(connection, company_id, recipient, *, send=False, receive_link=None):
    """Run only on a fresh, development-only fixture. No implicit .env access or commit."""
    if connection.get_autocommit() or connection.db not in ("super_admin_dev", b"super_admin_dev"):
        raise ValueError("Dedicated development transaction required")
    with connection.cursor(repository.DictCursor) as cursor:
        ledger = repository.Store(cursor)
        repository.validate_connection(connection, ledger)
        ledger.run("BEGIN PESSIMISTIC")
        try:
            plan = scenario(db.Store(connection,company_id), ledger, recipient, send=send, receive_link=receive_link)
        finally:
            connection.rollback()
        assert not ledger.one("SELECT id FROM subscription_plans WHERE id=%s",plan)
