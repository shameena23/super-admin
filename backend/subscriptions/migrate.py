"""Additive Step 3 migration. No implicit connection, credential lookup or startup hook."""
from pathlib import Path
import re
import ssl

from pymysql.cursors import Cursor

DATABASE = "super_admin_dev"
CORE = ("customer_accounts", "applications")
TABLES = ("subscription_plans", "subscription_plan_versions", "customer_subscriptions",
          "subscription_history", "subscription_usage", "billing_transactions",
          "subscription_notifications")


def plan():
    parts = [s.strip() for s in Path(__file__).with_name("schema.sql").read_text(
        encoding="utf-8").split(";") if s.strip()]
    if len(parts) != len(TABLES):
        raise ValueError("Unexpected migration length")
    for name, sql in zip(TABLES, parts):
        prefix = f"CREATE TABLE IF NOT EXISTS `{DATABASE}`.`{name}` ("
        if not sql.startswith(prefix) or not sql.endswith(")") or re.search(
                r"\b(SELECT|ALTER|DROP|DELETE|UPDATE(?! CURRENT_TIMESTAMP)|INSERT|TRUNCATE|REFERENCES)\b", sql, re.I):
            raise ValueError("Unexpected migration statement")
    return dict(zip(TABLES, parts))


def preflight(cursor):
    cursor.execute("SELECT DATABASE()")
    if cursor.fetchone() != (DATABASE,):
        raise ValueError("Expected the development database")
    cursor.execute("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=%s", (DATABASE,))
    existing = {row[0] for row in cursor.fetchall()}
    core = {}
    for name in CORE:
        if name not in existing:
            core[name] = "missing"
            continue
        cursor.execute(f"SELECT EXISTS(SELECT 1 FROM `{DATABASE}`.`{name}` LIMIT 1)")
        core[name] = "populated" if cursor.fetchone()[0] else "empty"
    return core, existing


def migrate(connection, *, apply=False):
    """Pass an idle dedicated PyMySQL connection opened with hostname-verified TLS."""
    if connection.db not in (DATABASE, DATABASE.encode()):
        raise ValueError("Expected a dedicated development connection")
    context = getattr(connection, "ctx", None)
    if not (getattr(connection, "_secure", False) and context
            and context.verify_mode == ssl.CERT_REQUIRED and context.check_hostname):
        raise ValueError("Verified TLS is required")
    statements = plan()
    with connection.cursor(Cursor) as cursor:
        core, existing = preflight(cursor)
        for name in existing.intersection(TABLES):
            cursor.execute("SELECT COLUMN_NAME FROM information_schema.COLUMNS "
                           "WHERE TABLE_SCHEMA=%s AND TABLE_NAME=%s", (DATABASE, name))
            columns = {r[0] for r in cursor.fetchall()}
            expected = set(re.findall(r"^  ([a-z_]+) ", statements[name], re.M))
            if not expected <= columns:
                raise ValueError(f"Existing {name} has incompatible columns. Review manually.")
        missing = [name for name in TABLES if name not in existing]
        if apply:
            for name in missing:
                cursor.execute(statements[name])
            _, after = preflight(cursor)
            if not set(TABLES) <= after:
                raise RuntimeError("Incomplete migration. Review before retrying.")
        return {"core": core, "created" if apply else "planned": missing}


if __name__ == "__main__":
    print("Offline plan only:", ", ".join(plan()))
