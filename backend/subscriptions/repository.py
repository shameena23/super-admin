"""Only a dedicated development connection may be supplied by the host."""
import ssl
from contextlib import contextmanager

import pymysql
from fastapi import HTTPException
from pymysql.cursors import DictCursor

from .migrate import DATABASE


class Store:
    def __init__(self, cursor):
        self.cursor = cursor

    def run(self, sql, *args):
        return self.cursor.execute(sql, args)

    def rows(self, sql, *args):
        self.run(sql, *args)
        return self.cursor.fetchall()

    def one(self, sql, *args):
        self.run(sql, *args)
        return self.cursor.fetchone()

    def insert(self, table, **values):
        # Callers supply fixed table names and validated model field names only.
        columns = ",".join(f"`{k}`" for k in values)
        marks = ",".join(["%s"] * len(values))
        self.run(f"INSERT INTO `{table}` ({columns}) VALUES ({marks})", *values.values())


def validate_connection(conn, store):
    ctx = getattr(conn, "ctx", None)
    if (conn.db not in (DATABASE, DATABASE.encode()) or not getattr(conn, "_secure", False)
            or not ctx or not ctx.check_hostname or ctx.verify_mode != ssl.CERT_REQUIRED
            or store.one("SELECT DATABASE() AS db")["db"] != DATABASE):
        raise HTTPException(503, "SUBSCRIPTION_STORE_UNAVAILABLE")


@contextmanager
def transaction(connect):
    if connect is None:
        raise HTTPException(503, "SUBSCRIPTION_STORE_UNAVAILABLE")
    try:
        with connect() as conn:
            with conn.cursor(DictCursor) as cursor:
                store = Store(cursor)
                validate_connection(conn, store)
                store.run("BEGIN PESSIMISTIC")
                try:
                    yield store
                    conn.commit()
                except Exception:
                    conn.rollback()
                    raise
    except pymysql.IntegrityError:
        raise HTTPException(409, "SUBSCRIPTION_CONFLICT") from None
    except (pymysql.MySQLError, OSError):
        raise HTTPException(503, "SUBSCRIPTION_STORE_UNAVAILABLE") from None
