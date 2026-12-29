import importlib.util
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
CUSTOMER_DIR = BACKEND_DIR / "api_integration"
PLATFORM_DIR = BACKEND_DIR / "onboarding"

if str(CUSTOMER_DIR) not in sys.path:
    sys.path.insert(0, str(CUSTOMER_DIR))

from sqlalchemy import inspect, text

from app.core.database import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


def _load_platform_module(name: str, rel_path: str):
    spec = importlib.util.spec_from_file_location(name, PLATFORM_DIR / rel_path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


_load_platform_module("platform_pkg", "app/__init__.py")
_load_platform_module("platform_pkg.core", "app/core/__init__.py")
_load_platform_module("platform_pkg.core.security", "app/core/security.py")
_load_platform_module("platform_pkg.modules", "app/modules/__init__.py")
_load_platform_module(
    "platform_pkg.modules.onboarding", "app/modules/onboarding/__init__.py"
)
_load_platform_module(
    "platform_pkg.modules.onboarding.models",
    "app/modules/onboarding/models.py",
)
_load_platform_module(
    "platform_pkg.modules.onboarding.schemas",
    "app/modules/onboarding/schemas.py",
)
_load_platform_module(
    "platform_pkg.modules.onboarding.service",
    "app/modules/onboarding/service.py",
)
_load_platform_module(
    "platform_pkg.modules.onboarding.company_sync",
    "app/modules/onboarding/company_sync.py",
)
onboarding_router_mod = _load_platform_module(
    "platform_pkg.modules.onboarding.router",
    "app/modules/onboarding/router.py",
)
portal_router_mod = _load_platform_module(
    "platform_pkg.modules.onboarding.portal_router",
    "app/modules/onboarding/portal_router.py",
)
workspace_router_mod = _load_platform_module(
    "platform_pkg.modules.onboarding.workspace_router",
    "app/modules/onboarding/workspace_router.py",
)

app.include_router(onboarding_router_mod.router)
app.include_router(portal_router_mod.router)
app.include_router(workspace_router_mod.router)

Base.metadata.create_all(bind=engine)


def _ensure_missing_columns() -> None:
    insp = inspect(engine)
    migrations = {
        "applications": {
            "status_reason": "VARCHAR(500) NULL",
            "owner_id": "VARCHAR(36) NULL",
            "plan_paused": "TINYINT(1) NOT NULL DEFAULT 0",
        },
        "customer_accounts": {
            "plan_tier": "VARCHAR(32) NOT NULL DEFAULT 'free'",
            "company_name": "VARCHAR(120) NULL",
            "job_title": "VARCHAR(100) NULL",
            "phone": "VARCHAR(30) NULL",
        },
        "api_credentials": {
            "name": "VARCHAR(100) NOT NULL DEFAULT 'Default Key'",
            "encrypted_secret": "TEXT NULL",
            "secret_mask": "VARCHAR(64) NULL",
        },
    }
    with engine.begin() as conn:
        for table, cols in migrations.items():
            if not insp.has_table(table):
                continue
            existing = {c["name"] for c in insp.get_columns(table)}
            for col_name, col_def in cols.items():
                if col_name not in existing:
                    conn.execute(
                        text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}")
                    )
        if insp.has_table("customer_accounts"):
            for col in insp.get_columns("customer_accounts"):
                if col["name"] == "application_id" and not col.get("nullable", True):
                    conn.execute(
                        text("ALTER TABLE customer_accounts MODIFY COLUMN application_id VARCHAR(36) NULL")
                    )
        if insp.has_table("api_credentials"):
            for col in insp.get_columns("api_credentials"):
                if col["name"] == "environment_variable" and not col.get("nullable", True):
                    conn.execute(
                        text("ALTER TABLE api_credentials MODIFY COLUMN environment_variable VARCHAR(120) NULL")
                    )


_ensure_missing_columns()
