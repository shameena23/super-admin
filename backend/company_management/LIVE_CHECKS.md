# Offline verification and integration

## Email

Configure the following in the server secret manager only. Use a dedicated Gmail sender with two-step verification and an App Password. Never put these values in Vite variables or source control.

    APP_URL=https://your-frontend-host
    SMTP_HOST=smtp.gmail.com
    SMTP_PORT=587
    SMTP_FROM=<dedicated sender email>
    SMTP_USER=<same sender email>
    SMTP_PASSWORD=<Gmail App Password>

SMTP takes priority when SMTP_HOST is set. Otherwise the existing Resend provider can be used. The company contact is Reply-To. Monitoring records mail events as sent when the provider accepts a message, or failed with a sanitized reason in operation_id. This does not prove inbox receipt. Retrying a failed invitation rotates its token. No raw link is written to the mail audit. Development tests serialize a real multipart message locally without external delivery.

## Subscription host

Mount subscriptions.routes.create_router using authenticated customer identity, a dedicated development connection and company_management.capacity.inventory. The subscription API defaults to /api on the frontend origin. Configure VITE_SUBSCRIPTION_API_URL if the host differs. The shared platform must supply authenticated customer and platform-admin roles. Never infer platform authority from company admin login. The standalone customer UI does not grant admin privileges.

Confirm applications.owner_id references customer_accounts.id and applications.id equals companies.company_id. Seat checks require this mapping. The plan projection stores subscription_plans.code in customer_accounts.plan_tier when present. Immediate cancellation and expiry project free. Confirm that these values are accepted before enabling integration. The trusted account writer must call subscriptions.lifecycle.apply_account_tier within its transaction for inbound changes, with a locked revision and verified payment where required. Alternatively the authenticated platform administrator can POST /api/admin/customers/{customer_id}/sync-tier with expected_revision after a core account change. This re-reads the stored tier, rejects stale revisions and never accepts a plan from the request. A paid change still requires verified payment. No database trigger or teammate module is installed. Current invoices use the linked company contact details and no tax line. Failed transactions show statements.

## Stripe test mode

Set STRIPE_TEST_SECRET_KEY and STRIPE_TEST_WEBHOOK_SECRET in the backend secret manager and configure an HTTPS APP_URL. Register /api/billing/stripe/webhook for checkout.session.completed and checkout.session.async_payment_succeeded in test mode. Only test credentials and test sessions are supported. The server creates a one-period Checkout payment for a pinned plan. The adapter validates raw event signatures, timestamps, session mode, amount, currency, customer metadata and revision. A verified event writes the invoice and entitlement change atomically. A repeated session ID does not grant a second period. Simulation is disabled with Stripe configured. Prices must be positive and expressible in cents for INR, USD, GBP or EUR. This does not set up automatic collection or tax calculation.

## Live checks still required

Use an isolated, unsubscribed test customer and linked company in super_admin_dev. Verify the owner and plan columns before testing. Use a restricted account with verified TLS, transaction privileges for fixture rows and permission to update plan_tier only on the test customer. No schema changes are made by the test. With dotenv loading disabled before importing Company Management, call company_management.integration_checks.run_development(connection, company_id, recipient) on a fresh development connection. It always rolls back. Only set send=True for an explicitly authorized test recipient and supply receive_link as a private callback returning the URL copied from the received email. Live acceptance checks the origin, route and token digest before use. SMTP delivery itself cannot be rolled back. The offline test parses a local MIME message and exercises employee login, seat counts, a simulated paid upgrade, invoice and downgrade. A sent rollback-test invitation cannot be used after rollback. Gmail receipt and Stripe sandbox verification require separate live checks.

## Evidence

The offline test suite blocks external connections and uses transient in-memory SQL and isolated fixtures. The Vite build uses a clean copy of both frontend module folders without environment files. Screenshots use fixture APIs and a test host enabling both role views. Automated checks cover viewport overflow, clipping on buttons and links, and overlapping visible controls. They do not certify every data length or interaction.
