import hashlib
import json
import os
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import inspect, text

from app.core.database import engine, get_session


def build_resource_catalog(endpoints: list[dict]) -> dict[str, list[str]]:
    catalog: dict[str, list[str]] = {}
    for ep in endpoints:
        if ep.get("status") != "approved":
            continue
        parts = [
            p for p in ep.get("path", "").split("/")
            if p and p != "api" and not p.startswith("{")
        ]
        resource = parts[0] if parts else "general"
        op_label = f"{ep['method']} {ep['path']}"
        ops = catalog.setdefault(resource, [])
        if op_label not in ops:
            ops.append(op_label)
    return catalog


def _upsert_company(session, application: dict, payload: str, now: datetime) -> None:
    existing = session.execute(
        text("SELECT company_id FROM companies WHERE company_id = :cid"),
        {"cid": application["id"]},
    ).first()
    if existing:
        session.execute(
            text(
                "UPDATE companies SET name = :name, "
                "approved_operations = :ops, updated_at = :now "
                "WHERE company_id = :cid"
            ),
            {
                "cid": application["id"],
                "name": application["name"],
                "ops": payload,
                "now": now,
            },
        )
    else:
        session.execute(
            text(
                "INSERT INTO companies "
                "(company_id, created_at, updated_at, name, approved_operations) "
                "VALUES (:cid, :now, :now, :name, :ops)"
            ),
            {
                "cid": application["id"],
                "now": now,
                "name": application["name"],
                "ops": payload,
            },
        )


def _seed_company_settings(session, application: dict, customer: dict | None, now: datetime) -> bool:
    existing = session.execute(
        text("SELECT company_id, date_format FROM company_settings WHERE company_id = :cid"),
        {"cid": application["id"]},
    ).first()
    if existing:
        if existing[1] not in ("ISO", "UK", "US"):
            session.execute(
                text(
                    "UPDATE company_settings SET date_format = 'ISO', updated_at = :now "
                    "WHERE company_id = :cid"
                ),
                {"cid": application["id"], "now": now},
            )
        return False
    session.execute(
        text(
            "INSERT INTO company_settings "
            "(company_id, created_at, updated_at, description, email, address, logo, date_format) "
            "VALUES (:cid, :now, :now, :description, :email, '', '', 'ISO')"
        ),
        {
            "cid": application["id"],
            "now": now,
            "description": application.get("description") or "",
            "email": (customer or {}).get("email") or "",
        },
    )
    return True


def _ensure_company_admin(
    session,
    application: dict,
    customer: dict | None,
    now: datetime,
) -> tuple[str | None, bool]:
    existing = session.execute(
        text("SELECT id FROM company_administrators WHERE company_id = :cid"),
        {"cid": application["id"]},
    ).first()
    if existing:
        admin_id = existing[0] or str(uuid.uuid4())
        session.execute(
            text(
                "UPDATE company_administrators "
                "SET id = :aid, email_verified = 1, is_owner = 1 "
                "WHERE company_id = :cid"
            ),
            {"aid": admin_id, "cid": application["id"]},
        )
        return admin_id, False

    if not customer or not customer.get("email"):
        return None, False

    email = customer["email"].strip().lower()
    email_taken = session.execute(
        text("SELECT company_id FROM company_administrators WHERE email = :email"),
        {"email": email},
    ).first()
    email_to_store = None if email_taken else email

    admin_id = str(uuid.uuid4())
    salt = os.urandom(16)
    pw_hash = hashlib.pbkdf2_hmac("sha256", os.urandom(32), salt, 100_000)
    prefix = email.split("@")[0][:40] or "admin"
    username = f"{prefix}-{application['id'][:8]}"
    session.execute(
        text(
            "INSERT INTO company_administrators "
            "(company_id, username, salt, password_hash, created_at, id, email, full_name, email_verified, is_owner) "
            "VALUES (:cid, :username, :salt, :pw_hash, :now, :id, :email, :full_name, 1, 1)"
        ),
        {
            "cid": application["id"],
            "username": username,
            "salt": salt,
            "pw_hash": pw_hash,
            "now": now,
            "id": admin_id,
            "email": email_to_store,
            "full_name": (customer.get("full_name") or prefix)[:120],
        },
    )
    return admin_id, True


def _create_workspace_session(session, company_id: str, admin_id: str, now: datetime) -> str:
    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
    session.execute(
        text(
            "INSERT INTO user_sessions "
            "(id, company_id, admin_id, token_hash, remember_me, expires_at, created_at) "
            "VALUES (:id, :cid, :aid, :th, 0, :exp, :now)"
        ),
        {
            "id": str(uuid.uuid4()),
            "cid": company_id,
            "aid": admin_id,
            "th": token_hash,
            "exp": now + timedelta(days=7),
            "now": now,
        },
    )
    return raw_token


def sync_approved_operations_to_company(
    application: dict,
    endpoints: list[dict],
    customer: dict | None = None,
    create_session: bool = False,
) -> dict:
    catalog = build_resource_catalog(endpoints)
    inspector = inspect(engine)
    synced_to_companies = False
    seeded_settings = False
    seeded_admin = False
    workspace_token = None

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    payload = json.dumps(catalog)

    with get_session() as session:
        if inspector.has_table("companies"):
            _upsert_company(session, application, payload, now)
            synced_to_companies = True
        if inspector.has_table("company_settings"):
            seeded_settings = _seed_company_settings(session, application, customer, now)
        if inspector.has_table("company_administrators"):
            admin_id, seeded_admin = _ensure_company_admin(session, application, customer, now)
            if create_session and admin_id and inspector.has_table("user_sessions"):
                workspace_token = _create_workspace_session(session, application["id"], admin_id, now)

    return {
        "company_id": application["id"],
        "synced_to_companies_table": synced_to_companies,
        "seeded_settings": seeded_settings,
        "seeded_admin": seeded_admin,
        "workspace_token": workspace_token,
        "resources": catalog,
    }
