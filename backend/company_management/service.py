import json
import hashlib
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from uuid import uuid4
from fastapi import HTTPException
from .models import Employee, Group, Invitation, Settings
from .audit import record
from .capacity import seats

def catalog(db):
    if not hasattr(db, "_catalog"):
        raw = db.one("companies").get("approved_operations")
        try:
            data = json.loads(raw) if isinstance(raw, (str, bytes)) else raw
        except ValueError:
            raise HTTPException(503, "Invalid approved operations catalog")
        if data is None:
            data = {}
        if not isinstance(data, dict) or any(
            not key or not isinstance(ops, list) or
            any(not isinstance(op, str) or not op.strip() for op in ops)
            for key, ops in data.items()
        ):
            raise HTTPException(503, "Invalid approved operations catalog")
        db._catalog = {key:list(dict.fromkeys(ops)) for key,ops in data.items()}
    return db._catalog


def operation_ids(grants):
    return sorted(f"{r}.{op}" for r, op in grants)


def pairs(data, resources):
    result = set()
    for resource, operations in data.items():
        if resource not in resources or not set(operations) <= set(resources[resource]):
            raise HTTPException(422, "Unknown resource or unsupported operation")
        result.update((resource, op) for op in operations)
    return result


def mapping(grants):
    result = {}
    for resource, op in sorted(grants):
        result.setdefault(resource, []).append(op)
    return result


def index(rows, field, value):
    result = defaultdict(list)
    for row in rows:
        result[row[field]].append(value(row))
    return result


def storage_id(resource, op):
    # Existing permission columns allow 80 characters. Keep full paths in the catalog.
    value = op if " /" in op else f"{resource}.{op}"
    return value if len(value) <= 80 else "sha256:" + hashlib.sha256(value.encode()).hexdigest()


def grant_index(db, table, field):
    # Never return stale permissions removed from the shared resource configuration.
    resources = catalog(db)
    stored = {(r,storage_id(r,op)):op for r,ops in resources.items() for op in ops}
    grants = defaultdict(list)
    for row in db.rows(table):
        resource = row["resource_id"]
        value = row["operation_id"]
        op = stored.get((resource,value),value.removeprefix(resource + "."))
        if op in resources.get(resource, ()):
            grants[row[field]].append((resource, op))
    return grants


def replace_grants(db, table, field, key, grants):
    db.remove(table, field, key)
    for resource, op in sorted(grants):
        db.insert(table, **{field: key}, resource_id=resource, operation_id=storage_id(resource,op))


def groups(db, records=None):
    members = index(db.rows("employee_groups"), "group_id", lambda r: r["employee_id"])
    grants = grant_index(db, "group_permissions", "group_id")
    return [Group(**r, members=members[r["id"]], permissions=mapping(grants[r["id"]]),
                  operation_ids=operation_ids(grants[r["id"]]))
            for r in (records if records is not None else db.rows("groups"))]


def save_group(db, data, key=None):
    grants = pairs(data.permissions, catalog(db))
    if key is None:
        key = str(uuid4())
        db.insert("groups", id=key, name=data.name, role_type=data.role_type)
    else:
        db.one("groups", id=key)
        db.update("groups", key, **data.model_dump(exclude={"permissions"}, exclude_unset=True))
    replace_grants(db, "group_permissions", "group_id", key, grants)
    return find(groups(db), key)


def find(items, key):
    for item in items:
        if item.id == key:
            return item
    raise HTTPException(404, "Record not found in this company")


def remove_record(db, table, key):
    if table == "employees" and not db.testing:
        if not db.run("SELECT id FROM employees WHERE company_id=%s AND id=%s FOR UPDATE",
                      db.company, key):
            raise HTTPException(404, "Record not found in this company")
    else:
        db.one(table, id=key)
    if table == "employees":
        seats(db, "release")
    if table == "groups":
        for link in ("employee_groups", "invitation_groups", "group_permissions"):
            db.remove(link, "group_id", key)
    else:
        for link in ("employee_groups", "employee_permission_restrictions"):
            db.remove(link, "employee_id", key)
    db.remove(table, "id", key)


def maximum(grants, ids):
    return set().union(*(grants[g] for g in ids))


def employees(db, employee_id=None, records=None):
    where = {"employee_id": employee_id} if employee_id else {}
    links = index(db.rows("employee_groups", **where), "employee_id", lambda r: r["group_id"])
    grants = grant_index(db, "group_permissions", "group_id")
    limits = grant_index(db, "employee_permission_restrictions", "employee_id")
    result = []
    for row in (records if records is not None else db.rows("employees", **({"id": employee_id} if employee_id else {}))):
        key = row["id"]
        allowed = maximum(grants, links[key])
        restricted = set(limits[key]) if row["restricted"] else set()
        effective = allowed & restricted if row["restricted"] else allowed
        if row.get("is_owner"):
            effective = pairs(catalog(db), catalog(db))
        if row["status"] != "active":
            effective = set()
        result.append(Employee(**row, groups=links[key], effective=mapping(effective),
                               operation_ids=operation_ids(restricted),
                               effective_operation_ids=operation_ids(effective),
                               restrictions=mapping(restricted) if row["restricted"] else None))
    return result


def check_groups(db, ids):
    if len(set(ids)) != len(ids) or not set(ids) <= {g["id"] for g in db.rows("groups")}:
        raise HTTPException(422, "Select distinct groups from this company")


def assign(db, key, ids):
    db.one("employees", id=key)
    check_groups(db, ids)
    db.remove("employee_groups", "employee_id", key)
    for group in ids:
        db.insert("employee_groups", employee_id=key, group_id=group)


def restrict(db, key, data):
    employee = find(employees(db), key)
    grants = grant_index(db, "group_permissions", "group_id")
    requested = pairs(data or {}, catalog(db))
    if not requested <= maximum(grants, employee.groups):
        raise HTTPException(422, "Restrictions exceed group grants")
    db.update("employees", key, restricted=int(data is not None))
    replace_grants(db, "employee_permission_restrictions", "employee_id", key, requested)


def now():
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


def expire(db):
    for row in db.run("SELECT id FROM invitations WHERE company_id=%s AND status='pending' "
                      "AND expires_at<=%s", db.company, now()):
        key = row["id"]
        db.update("invitations",key,status="expired",pending_email=None,invite_token_hash=None)
        groups = [r["group_id"] for r in db.rows("invitation_groups", invitation_id=key)]
        record(db,"invitations","expire",key,actor="system",groups=groups)


def invitations(db, records=None):
    if records is None:
        expire(db)
    links = index(db.rows("invitation_groups"), "invitation_id", lambda r: r["group_id"])
    return [Invitation(**{**row, "operation_ids":json.loads(row.get("operation_ids") or "[]")},
                       groups=links[row["id"]]) for row in (records if records is not None else db.rows("invitations"))]


def expiry(db):
    rows = db.rows("company_settings")
    return now() + timedelta(days=rows[0].get("invite_days", 7) if rows else 7)


def resend(db, key, token_hash):
    # Serialize token rotation against public acceptance, which locks this same row.
    if not db.testing:
        db.run("SELECT id FROM invitations WHERE company_id=%s AND id=%s FOR UPDATE",db.company,key)
    invitation = find(invitations(db), key)
    if invitation.status not in ("pending", "expired"):
        raise HTTPException(409, "Invitation cannot be resent")
    if db.rows("employees", email=invitation.email) or any(
            r["id"] != key for r in db.rows("invitations", pending_email=invitation.email)):
        raise HTTPException(409, "Employee or pending invitation already exists")
    db.update("invitations", key, invite_token_hash=token_hash, pending_email=invitation.email,
              status="pending", expires_at=expiry(db))
    return find(invitations(db), key)


def bulk_employees(db, data):
    check_groups(db, data.group_ids)
    selected = [db.one("employees", id=key) for key in data.employee_ids]
    if any(row.get("is_owner") for row in selected):
        raise HTTPException(403, "Owners cannot be changed in bulk")
    for row in selected:
        key = row["id"]
        if data.status and row["status"] != data.status:
            db.update("employees", key, status=data.status)
            record(db, "employees", data.status, key)
        if data.group_ids:
            existing = {r["group_id"] for r in db.rows("employee_groups", employee_id=key)}
            new = set(data.group_ids) - existing
            for group in sorted(new):
                db.insert("employee_groups", employee_id=key, group_id=group)
            if new:
                record(db, "employees", "assign", key, groups=sorted(existing | new))
    return {"selected":len(selected)}


def invite(db, data, token_hash=None):
    check_groups(db, data.groups)
    if db.rows("employees", email=data.email):
        raise HTTPException(409, "Employee already exists")
    expire(db)
    key = str(uuid4())
    db.insert("invitations", id=key, email=data.email, pending_email=data.email, invite_token_hash=token_hash,
              role_type=data.role_type, status="pending", created_at=now(), expires_at=expiry(db))
    for group in data.groups:
        db.insert("invitation_groups", invitation_id=key, group_id=group)
    return find(invitations(db), key)


def transition(db, key, acceptance=None, credentials=None):
    invitation = find(invitations(db), key)
    if invitation.status != "pending":
        raise HTTPException(409, "Only pending invitations can change")
    if acceptance:
        seats(db, "allocate")
        employee = str(uuid4())
        db.insert("employees", id=employee, name=acceptance.name,
                  email=invitation.email, role_type=invitation.role_type, status="active", created_at=now(), **(credentials or {}))
        assign(db, employee, invitation.groups)
        grants = grant_index(db,"group_permissions","group_id")
        requested = {(r,op) for r,ops in catalog(db).items() for op in ops
                     if f"{r}.{op}" in invitation.operation_ids}
        restrict(db,employee,mapping(maximum(grants,invitation.groups) & requested))
        record(db,"employees","create",employee,actor=employee,groups=invitation.groups)
        record(db,"invitations","accept",key,actor=employee,employee=employee,groups=invitation.groups)
    db.update("invitations", key, status="accepted" if acceptance else "cancelled",
              pending_email=None, invite_token_hash=None)
    return find(invitations(db), key)


def settings(db):
    row = db.one("company_settings")
    return Settings(name=db.one("companies")["name"],
                    **{k: row[k] for k in Settings.model_fields if k in row and k != "name"})
