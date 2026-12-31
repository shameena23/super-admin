import hashlib
import hmac
import json
import secrets
import time
from unittest import TestCase
from fastapi import HTTPException
from . import models, plans, stripe_test
from .test_billing import Ledger
from .test_lifecycle import terms


class StripeTests(TestCase):
    def setUp(self):
        self.db=Ledger()
        plan=plans.publish(self.db,models.NewPlan(code="P",**terms(monthly_price=25)))
        self.payment={"id":"cs_test_"+secrets.token_hex(12),"livemode":False,
                      "payment_status":"paid","amount_total":2500,"currency":"inr","mode":"payment",
                      "metadata":{"customer_id":"customer","plan_id":plan["id"],"plan_version":"1",
                                  "billing_cycle":"monthly","expected_revision":"0"}}

    def test_verified_transaction_once(self):
        self.assertTrue(stripe_test.settle(self.db,self.payment,None)["verified"])
        self.assertTrue(stripe_test.settle(self.db,self.payment,None)["duplicate"])
        self.assertEqual(len(self.db.payments),1)
        self.assertEqual(len(self.db.events),1)

    def test_wrong_price_currency_or_mode(self):
        for override in (dict(currency="usd"),dict(amount_total=100),dict(payment_status="unpaid"),dict(livemode=True)):
            with self.assertRaises(HTTPException):
                stripe_test.settle(self.db,{**self.payment,**override},None)
        self.assertFalse(self.db.accounts)
        self.assertFalse(self.db.payments)

    def test_signature_and_replay_window(self):
        raw=json.dumps({"livemode":False,"data":{"object":self.payment}}).encode()
        secret=secrets.token_hex(32)
        def header(stamp):
            digest=hmac.new(secret.encode(),str(stamp).encode()+b"."+raw,hashlib.sha256).hexdigest()
            return f"t={stamp},v1={digest}"
        stamp=int(time.time())
        valid=header(stamp)
        self.assertEqual(stripe_test.signed_event(raw,valid,secret)["data"]["object"],self.payment)
        for body,signature in [(raw+b" ",valid),(raw,header(stamp-600)),(raw,"")]:
            with self.assertRaises(HTTPException):
                stripe_test.signed_event(body,signature,secret)
