# Subscription UI

Mount in the host Vite app inside its authenticated React Router.

```jsx
import SubscriptionRoutes from './subscriptions/routes'

<Route path="/subscriptions/*" element={
  <SubscriptionRoutes accountKey={session.customerId || session.actorId}
    platformAdmin={session.isPlatformAdmin === true}
    customerAccess={Boolean(session.customerId)} />
}/>
```

Use a stable accountKey and remount on identity changes. The host supplies the authenticated session and shared theme variables. The default client uses same-origin /api with credentials. Configure VITE_SUBSCRIPTION_API_URL with the trusted API base including /api, or pass a stable authenticated api(path, method, data) function that returns parsed JSON and throws errors with status and code. No browser-stored role or customer ID grants access.

The plan manager uses /api/admin/plans with version checks and soft archival. The customer UI uses /api/plans and /api/subscription routes. Paid changes require the server verifier. Billing history expects GET /api/billing/history?limit=50&offset=0 returning an array of transactions. Missing billing support is shown explicitly. Pass simulateBilling={true} to SubscriptionRoutes only with an isolated simulation-enabled backend. Notifications use the authenticated subscription inbox.
