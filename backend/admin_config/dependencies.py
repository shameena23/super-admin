"""Authentication (reused from company_management) and the database session."""
import importlib

import pymysql
from fastapi import Depends, HTTPException, Request

from . import db
from .repositories import Repository

# Works both as "admin_config" (run from backend/) and "backend.admin_config".
_PREFIX = __package__.rpartition(".")[0]
_AUTH = f"{_PREFIX}.company_management.auth" if _PREFIX else "company_management.auth"


def signed_in_company(request: Request) -> str:
    """company_id of the signed-in owner. Fails closed if auth is not available."""
    try:
        owner = importlib.import_module(_AUTH).owner
    except (ImportError, AttributeError):
        raise HTTPException(503, "Sign-in service is not installed")
    return owner(request)


def own_company(company_id: str, signed: str = Depends(signed_in_company)) -> str:
    if company_id != signed:
        raise HTTPException(403, "You cannot access this company")
    return signed


def repository():
    connection = None
    try:
        connection = db.connect()
        yield Repository(connection)
        connection.commit()
    except pymysql.IntegrityError:
        raise HTTPException(409, "Conflicting record")
    except (db.DatabaseNotConfigured, pymysql.MySQLError, OSError):
        raise HTTPException(503, "Database unavailable. Check configuration and schema.")
    finally:
        if connection:
            connection.close()  # uncommitted work is rolled back
