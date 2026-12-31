import unittest
import secrets
from . import auth, integration_checks, mail


class MailTemplates(unittest.TestCase):
    def test_receipt_must_match_origin_and_single_use_token(self):
        raw = secrets.token_urlsafe(32)
        base = "https://app.example"
        link = base + "/#/accept-invite?token=" + raw
        digest = auth.digest(raw)
        self.assertEqual(integration_checks.received_token(link, base, digest), raw)
        for other in (link+"a", link.replace("app.example","other.example"), link.replace("accept-invite","reset-password")):
            with self.assertRaises(ValueError):
                integration_checks.received_token(other, base, digest)

    def test_all_alternatives(self):
        for purpose in ("accept-invite","verify-email","reset-password","plan-limit"):
            title,text,html=mail.template("https://example.com",purpose,"80%" if purpose=="plan-limit" else "ab&cd","<Test>")
            self.assertIn(title,text)
            self.assertIn(title,html)
            self.assertIn("&lt;Test&gt;",html)
            self.assertIn("viewport",html)
            if purpose!="plan-limit":
                self.assertIn("ab%26cd",html)
                self.assertIn("ab%26cd",text)
