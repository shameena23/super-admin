# Super Admin

Collaborative internship project with modular ownership across backend and frontend.

## Team Structure & Ownership

### Backend (`backend/`)
- **Core / Lead (`You`)**: `core/`, `auth/`, `onboarding/`, `api_integration/`, `ai_engine/`, `dev_core.py`
- **Member 2**: `admin_config/`, `dev_member2.py`
- **Member 3**: `company_management/`, `dev_member3.py`

### Frontend (`frontend/src/`)
- **Core / Lead (`You`)**: `core-platform/`, `shared/`, `App.jsx`, `main.jsx`
- **Member 2**: `dynamic-admin/`
- **Member 3**: `company-management/`
- **Common Data**: `mocks/`

## Collaboration Workflow

1. **Clone the repo**:
   ```bash
   git clone git@github.com:shameena23/super-admin.git
   cd super-admin
   ```
2. **Create a feature branch** before making changes (never push directly to `main`):
   ```bash
   git checkout -b feat/<your-name>-<feature>
   ```
3. **Commit & push your branch**:
   ```bash
   git add .
   git commit -m "feat: describe your change"
   git push -u origin feat/<your-name>-<feature>
   ```
4. **Open a Pull Request** on GitHub to merge into `main`, and pull latest `main` regularly:
   ```bash
   git checkout main
   git pull origin main
   ```
