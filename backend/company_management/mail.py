"""Multipart mail with STARTTLS or Resend and sanitized delivery audit records."""
import json
import logging
import os
import smtplib
import ssl
from email.message import EmailMessage
from http.client import HTTPSConnection
from html import escape
from email.utils import parseaddr
from urllib.parse import quote, urlsplit
from fastapi import HTTPException
from . import db


def app_url():
    base = os.getenv("APP_URL", "" if db.production() else "http://localhost:5173").rstrip("/")
    url = urlsplit(base)
    local = not db.production() and os.getenv("APP_ENV") == "development"
    if (not url.hostname or url.username or url.path or url.fragment or url.query or
            (url.scheme != "https" and not (local and url.scheme == "http"
             and url.hostname in {"localhost", "127.0.0.1"}))):
        raise HTTPException(503, "Email service is not configured")
    return base


def config():
    base = app_url()
    sender = os.getenv("SMTP_FROM")
    host = os.getenv("SMTP_HOST")
    local = not db.production() and os.getenv("APP_ENV") == "development"
    if (not local and not os.getenv("RESEND_API_KEY", "").strip()
             and (not sender or not host or not os.getenv("SMTP_USER")
                            or not os.getenv("SMTP_PASSWORD"))):
        raise HTTPException(503, "Email service is not configured")
    return base, host, sender


def template(base, purpose, token, company):
    title, body, button = {
        "accept-invite": ("Accept your employee invitation", "You have been invited to join your team.", "Accept invitation"),
        "verify-email": ("Verify your email", "Confirm your email to finish setting up your account.", "Verify email"),
        "reset-password": ("Reset your password", "Choose a new password within one hour.", "Reset password"),
        "plan-limit": ("Plan limit warning", "Your team has reached " + token + " of its employee allowance.", "Review usage"),
    }[purpose]
    warning = purpose == "plan-limit"
    url = base + ("/subscriptions/usage" if warning else f"/#/{purpose}?token={quote(token, safe='')}")
    note = "Review capacity before inviting more employees." if warning else "This link is single-use. Ignore it if you did not request it."
    text = f"{company}\n{title}\n{body}\n{button}: {url}\n{note}"
    html = f"""<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
    <body style="background:#f4f6fc;padding:4%;font:16px/1.6 Arial;color:#18243b">
    <div style="max-width:520px;margin:auto;background:white;padding:6%;border-radius:16px">
    <strong style="color:#4338ca">{escape(company)}</strong><h1 style="font-size:24px">{title}</h1>
    <p>{escape(body)}</p><p><a href="{escape(url)}" style="display:inline-block;padding:12px 20px;
    background:#4338ca;border-radius:8px;color:white;text-decoration:none">{button}</a></p>
    <small>{note}</small></div></body></html>"""
    return title, text, html


def multipart(sender, email, title, text, html, reply):
    message = EmailMessage()
    message["From"], message["To"], message["Subject"] = sender, email, title
    if reply:
        message["Reply-To"] = reply
    message.set_content(text)
    message.add_alternative(html, subtype="html")
    return message


def deliver(email, token, purpose, *, company="Super Admin", reply=None, tenant=None, target=None):
    reason = ""
    try:
        base, host, sender = config()
        title, text, html = template(base, purpose, token, company)
        if reply and (parseaddr(reply)[1] != reply or "@" not in reply or any(x in reply for x in "\r\n")):
            raise ValueError()
        key = os.getenv("RESEND_API_KEY", "").strip()
        if key and not host:
            payload = {"from": os.getenv("RESEND_FROM") or "Super Admin <onboarding@resend.dev>",
                       "to": [email], "subject": title, "text": text, "html": html}
            if reply:
                payload["reply_to"] = reply
            conn = HTTPSConnection("api.resend.com", timeout=10)
            try:
                conn.request("POST", "/emails", json.dumps(payload),
                             {"Authorization": "Bearer " + key, "Content-Type": "application/json",
                              "User-Agent": "SuperAdmin/1.0"})
                response = conn.getresponse()
                if not 200 <= response.status < 300:
                    reason = "provider_" + str(response.status)
            finally:
                conn.close()
        elif not host:
            reason = "not_configured"
        else:
            message = multipart(sender, email, title, text, html, reply)
            with smtplib.SMTP(host, int(os.getenv("SMTP_PORT", "587")), timeout=10) as smtp:
                smtp.starttls(context=ssl.create_default_context())
                smtp.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
                smtp.send_message(message)
    except smtplib.SMTPAuthenticationError:
        reason = "authentication"
    except smtplib.SMTPRecipientsRefused:
        reason = "recipient_rejected"
    except (KeyError, ValueError, HTTPException):
        reason = "configuration"
    except Exception:
        reason = "transport"
    if tenant:
        from . import auth, audit
        try:
            with auth.database() as store:
                store.company = tenant
                audit.record(store, "mail", purpose + ("." + reason if reason else ""), target,
                             status="failed" if reason else "sent", actor="mailer")
        except Exception:
            logging.error("Mail audit unavailable")
    if reason:
        logging.error("Mail delivery failed (%s)", reason)
    return not reason


def queue(tasks, store, email, token, purpose, target):
    settings = store.one("company_settings")
    tasks.add_task(deliver, email, token, purpose, company=store.one("companies")["name"],
                   reply=settings.get("email"), tenant=store.company, target=target)


def warn(store, tasks, percent):
    email = store.one("company_settings").get("email")
    if email:
        queue(tasks, store, email, percent, "plan-limit", store.company)
