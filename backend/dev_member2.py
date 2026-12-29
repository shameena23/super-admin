"""Run Member 2's module locally on port 8003: python dev_member2.py (from backend/).

ADMIN_CONFIG_DEMO=1 turns off sign-in for companies named demo-*, for this computer only.
"""
import os

import uvicorn
from fastapi import HTTPException, Request

from admin_config.dependencies import signed_in_company
from admin_config.main import app
from admin_config.repositories import Repository

DEMO_COMPANY = "demo-foodora"


def demo_owner(request: Request):
    if not request.client or request.client.host not in {"127.0.0.1", "::1"}:
        raise HTTPException(403, "Demo sign-in works only on this computer")
    company = request.path_params.get("company_id", DEMO_COMPANY)
    if not company.startswith("demo-"):
        raise HTTPException(403, "Demo mode serves only demo companies")
    return company


if __name__ == "__main__":
    if os.getenv("ADMIN_CONFIG_DEMO") == "1" and "RENDER" not in os.environ:
        app.dependency_overrides[signed_in_company] = demo_owner
        # Demo companies have no rows in Member 3's groups table.
        Repository.group_exists = lambda self, company_id, group_id: True
        print("DEMO MODE: sign-in is off for demo-* companies")
    uvicorn.run(app, host="127.0.0.1", port=8003)
