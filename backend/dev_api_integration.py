import importlib.util
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
CUSTOMER_DIR = BACKEND_DIR / "api_integration"
PLATFORM_DIR = BACKEND_DIR / "onboarding"

if str(CUSTOMER_DIR) not in sys.path:
    sys.path.insert(0, str(CUSTOMER_DIR))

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
