"""Allowlisted directory queries and bounded, validated CSV batches."""
import csv
import io
from fastapi import HTTPException, Query
from pydantic import BaseModel, Field, ValidationError
from . import models, service


class Filters:
    def __init__(self, limit: int | None = Query(None, ge=1, le=100),
                 offset: int = Query(0, ge=0), search: str = Query("", max_length=120),
                 role: str = "", status: str = "", sort: str = "", group: str = ""):
        self.limit, self.offset, self.search = limit, offset, search.strip().lower()
        self.role, self.status, self.sort, self.group = role, status, sort, group


def listing(db, table, f):
    render = {"groups": service.groups, "employees": service.employees,
              "invitations": service.invitations}[table]
    if not (f.limit or f.offset or f.search or f.role or f.status or f.sort or f.group):
        return render(db)
    if table == "invitations":
        service.expire(db)
    cols = {"groups": ["name"], "employees": ["name", "email"], "invitations": ["email"]}[table]
    allowed = cols + ["role_type"] + ([] if table == "groups" else ["created_at", "status"])
    order = f.sort or cols[0]
    if order not in allowed or (f.group and table != "employees"):
        raise HTTPException(422, "Invalid directory filter")
    clauses, args = ["d.company_id=%s"], [db.company]
    if f.search:
        clauses.append("(" + " OR ".join(f"INSTR(LOWER(d.{k}),%s)>0" for k in cols) + ")")
        args.extend([f.search] * len(cols))
    if f.role:
        clauses.append("d.role_type=%s")
        args.append(f.role)
    if f.status and table == "groups":
        if f.status not in ("empty", "populated"):
            raise HTTPException(422, "Unknown membership status")
        clauses.append(("NOT " if f.status == "empty" else "") + "EXISTS (SELECT 1 FROM employee_groups g WHERE g.company_id=d.company_id AND g.group_id=d.id)")
    elif f.status:
        clauses.append("d.status=%s")
        args.append(f.status)
    if f.group:
        clauses.append("EXISTS (SELECT 1 FROM employee_groups g WHERE g.company_id=d.company_id AND g.employee_id=d.id AND g.group_id=%s)")
        args.append(f.group)
    source = f" FROM `{table}` d WHERE " + " AND ".join(clauses)
    total = db.run("SELECT COUNT(*) AS n" + source, *args)[0]["n"]
    direction = "DESC" if order == "created_at" else "ASC"
    limit = f.limit or 25
    rows = db.run("SELECT d.*" + source + f" ORDER BY d.{order} {direction},d.id LIMIT %s OFFSET %s",
                  *args, limit, f.offset)
    return {"items": render(db, records=rows) if rows else [], "total": total,
            "limit": limit, "offset": f.offset}


class Batch(BaseModel):
    csv_text: str = Field(min_length=1, max_length=65536)
    send: bool = False


def preview(store, text):
    reader = csv.DictReader(io.StringIO(text.lstrip("\ufeff")), strict=True)
    result, seen = [], set()
    try:
        fields = reader.fieldnames or []
        if "email" not in fields or len(set(fields)) != len(fields) or set(fields)-{"email","role_type","groups"}:
            raise HTTPException(422, "Use email,role_type,groups columns")
        for line in reader:
            if len(result) >= 100:
                raise HTTPException(422, "Maximum 100 rows")
            row = {"line": reader.line_num, "email": line.get("email") or ""}
            try:
                if None in line:
                    raise ValueError
                data = models.Invite(email=row["email"], role_type=line.get("role_type") or "department_member",
                                     groups=[g.strip() for g in (line.get("groups") or "").split(";") if g.strip()])
                service.check_groups(store, data.groups)
                if (data.email in seen or store.rows("employees",email=data.email)
                        or store.rows("invitations",pending_email=data.email)):
                    row["error"] = "Duplicate employee or pending invitation"
                else:
                    seen.add(data.email)
                    row["data"] = data
            except (HTTPException, ValidationError, ValueError):
                row["error"] = "Check email, role and group IDs"
            result.append(row)
    except csv.Error:
        raise HTTPException(422, "Invalid CSV quoting")
    return result
