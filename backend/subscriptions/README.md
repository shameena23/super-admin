# Step 3 · Development subscription schema

Only the subscription module owns these seven tables. This migration does not change Company Management, create accounts, seed prices, or enable billing.

## Preflight and rollout

Run `python -m subscriptions.migrate` from backend to validate the offline plan and `python -m unittest subscriptions.test_migrate` for isolated tests. PyMySQL is required.

Use a dedicated, idle PyMySQL connection already configured for `super_admin_dev` with a trusted CA and certificate and hostname verification. The runner does not load environment files. Call `migrate(connection)` first. It checks the selected database and reports whether each core table is missing, empty or populated without returning customer data. If metadata visibility is restricted, confirm table presence with the integration owner. Review existing types, indexes and any conflicts before applying. The runner checks required column names only.

After separate approval, call `migrate(connection, apply=True)` on a fresh dedicated connection with CREATE privileges. Do not run the SQL directly, as that bypasses preflight. TiDB DDL can commit independently. If interrupted, inspect the tables and repeat the dry run before retrying. Never drop existing tables to roll back. Leave unused tables in place.

## Integration invariants

- `customer_id` references `customer_accounts.id`. Notification `company_id` references `applications.id` / `companies.company_id`. Both are nullable VARCHAR(36) without external foreign keys. Missing or empty core tables do not block schema creation. Until the ownership mapping is verified, reject entitlement requests for unlinked accounts. Never infer ownership from email or names.
- Plans start inactive. Publish a new immutable version with a complete price, trial, feature and limit snapshot before updating the plan pointer. NULL numeric limits mean unlimited, zero means none. Validate nonnegative prices and allowlisted feature keys. Use UTC throughout.
- One subscription per linked customer across companies. Keep the same subscription ID across renewals, preserve trial dates, and record each revision in history. Plan changes refer to the exact version. Downgrades mark excess usage and pause new creation without removing existing records.
- Later writers must lock the customer subscription row in a pessimistic transaction, verify ownership and feature access, then check and update counters with the protected write. Use stable period starts for inventory counters and cycle boundaries for metered usage. Uniqueness alone does not enforce quotas.
- Billing stores simulated reference IDs, amounts and verification state only. Never store card data, provider payloads, credentials or customer business records. Notifications use deduplicated event codes. GET /api/subscription/notifications lists customer notices. PATCH /api/subscription/notifications/{id}/read acknowledges one. Period warnings are evaluated on inbox reads and usage warnings on counter updates. No external delivery.

Only in isolated development, pass simulate_billing=True to create_router without a payment verifier. POST /api/billing/simulate accepts plan_id, plan_version, expected_revision, billing_cycle, outcome (success or failure) and a UUID idempotency_key. Success changes development entitlements. A declined initial checkout uses an attempt UUID in subscription_id without provisioning a subscription. GET /api/billing/history lists the authenticated customer's transactions.

## Step 4 integration

Mount subscriptions.routes.create_router(identity, connect, verify_payment) once at the application root. The prefix is /api. The unbound router denies requests. The host must supply:

- identity, a trusted FastAPI dependency returning models.Principal after validating a platform session and customer subscription management rights. Set platform_admin only for platform administrators. Never derive these fields from request body or unsigned headers.
- connect, a factory returning a fresh, dedicated PyMySQL connection to super_admin_dev with verified TLS. No environment files are loaded here.
- verify_payment, optional until billing integration. For a positive price it must atomically claim a verified single-use reference inside the same transaction and match customer, plan version, cycle, amount and currency. It receives (store, principal, change_request, amount, currency) and must return True. Missing verification rejects the request.

Authenticated GET /api/plans and /api/plans/{id} show active offers. Platform admins use /api/admin/plans for list and create, and /api/admin/plans/{id} for detail, full replacement or soft archive. Updates require expected_version in the body, archival requires it in the query. Code is immutable. Null capacity means unlimited.

GET /api/subscription and /api/subscription/history read the signed-in customer's state. POST /api/subscription/trial takes plan_id and plan_version. POST /api/subscription/change-plan also takes billing_cycle (monthly or yearly), expected_revision (0 for first activation), and payment_ref for paid terms. POST /api/subscription/cancel takes expected_revision and optional at_period_end (default true). Refresh the snapshot after a revision conflict.

One trial is allowed before first activation. Changes start a fresh period immediately. Expiry and scheduled cancellation are reconciled on access. Periods use UTC and calendar months or years. No background renewals, charges or usage enforcement run in this step. The lifecycle only warns about reduced limits. The later entitlement engine must check actual usage.

## Step 5 · Usage and entitlement integration

GET /api/subscription/usage and /api/subscription/features use the signed-in customer only. No public mutation endpoint is provided. The engine reads the pinned plan version. Unlimited is null, zero blocks creation. An unavailable inventory count is reported as used=null, available=false. AI consumption uses the subscription period. Inventory uses a fixed UTC bucket independent of renewals.

Call Entitlements(store, user, company_customer=resolve, inventory=count) inside repository.transaction. Supply a trusted principal and two server-side callbacks using the same store. resolve(store, company_id) must verify ownership and return the canonical customer ID. count(store, customer_id, metric) supplies a trusted account-wide initial count before the first mutation, or None when unavailable. Pass inventory=count to create_router too. Do not assume zero for unknown inventory.

check_company_limit(customer_id), check_employee_limit(company_id) and check_feature_access(customer_id, feature) are policy checks. A check alone reserves nothing. Before creation, call track_usage(customer_id, metric, amount=1, company_id=...) and perform the protected insert in the SAME transaction. Employee operations require the company ID. For a confirmed removal call release_usage in the same transaction. AI usage cannot be released. All inventory writers must participate once a counter exists. Lock the subscription before other resources, propagate failures for rollback, and never retry a committed allocation blindly.

Metrics are companies, employees, dashboards, api_endpoints and ai_usage. A downgrade preserves inventory, flags known excess and blocks increases to capped metrics. Consumption for a new billing period starts at zero. Platform integration, authoritative baseline counts and live database validation remain separate.
