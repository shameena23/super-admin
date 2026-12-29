# admin_config

Stores, validates and serves Dynamic Admin Panel and Studio configs.

## Setup (from `backend/`)

1. `pip install -r admin_config/requirements.txt`
2. Copy `admin_config/.env.example` to `admin_config/.env` and fill it in.
3. Run `admin_config/schema.sql` against `super_admin_dev` (creates one table).
4. `python dev_member2.py` (port 8003).
5. Tests: `python -m pytest admin_config/tests`

Sign-in comes from `company_management.auth.owner`. Until that module is on your
branch, every request returns 503.

## Local demo without sign-in

`ADMIN_CONFIG_DEMO=1 python dev_member2.py` turns off sign-in for companies named `demo-*`,
for requests from this computer only. PowerShell: `$env:ADMIN_CONFIG_DEMO="1"; python dev_member2.py`.
Never use this on a hosted server.

## Mounting in the combined server

```python
from admin_config.router import router as admin_config_router
app.include_router(admin_config_router)
```

## API (prefix `/api/admin-config`, signed-in owner of `company_id` only)

| Call | Notes |
|---|---|
| `GET /templates` | 3 starters (any signed-in owner) |
| `GET /{company_id}` | all panels |
| `GET /{company_id}/active?group_id=` | published panel; 404 if none; no fallback from department to main |
| `PUT /{company_id}` | create or update; saving a published panel changes it at once |
| `POST /{company_id}/publish` | body `{"panel_type": ..., "group_id": ...}` |
| `DELETE /{company_id}/{config_id}` | 204, or 404 |

## Frontend mapping

Implemented in `frontend/src/dynamic-admin/services/adminConfigApi.js`.

| Frontend | Backend |
|---|---|
| `panel_id` `main` | `panel_type: admin`, no `group_id` |
| other `panel_id` | `panel_type: department`, `group_id: panel_id` |
| `config.navigation` | `sidebar` |
| `config.widgets`, `resources`, `template` | same names |
| `dashboard_name`, `theme`, `logo`, `overrides` | inside `branding` |

`onSaveConfig` does a PUT and then a publish. Studio `overrides` are read back from
`branding.overrides`, so hidden items can be turned on again.

## Known gaps

- `company_id` is not returned by `/api/auth/session`, so the app must supply it.
- Employees cannot read panels; only `auth.owner` sessions are accepted.
- A department panel keeps the main-panel changes it had when saved.
