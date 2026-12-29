# Company workspace

Mount the default export from `routes.jsx` under the shared React Router. The shared app supplies React, React DOM and react-router-dom.

```jsx
import CompanyRoutes from './company-management/routes.jsx'

// Inside the host's existing Routes
<Route path="/company-workspace/*" element={<CompanyRoutes />} />
```

Set `VITE_COMPANY_API_URL` in the host Vite environment. Local default is `http://localhost:8002/api`. For a same-origin production proxy use `/api`. Configure SPA fallback for deep links. The standalone Vercel config retains the existing Render proxy.

The platform can open `/company-workspace/?sso=<token>` with a company session token accepted by FastAPI. The module replaces the URL, stores the token under `cm_sso_token` in sessionStorage and validates the session. Logout and unauthorized responses clear it. Avoid logging token-bearing URLs.

Direct account routes include `login`, `employee-login`, `register`, `forgot-password`, `reset-password`, `verify-email` and `accept-invite`. Legacy hash links are accepted when the workspace is mounted. If existing emails target the platform root, route those account hashes into the workspace while preserving the fragment.

## Standalone preview

From this directory run `npm ci`, then `npm run dev` or `npm run build`. Standalone entry files are only for this preview and independent deployment. Use the host's dependencies when embedding to avoid duplicate React instances.

Mock acceptance requires a disposable local backend, the Vite development server on localhost and `VITE_COMPANY_MOCK_ACCEPT=true`. It is unavailable in a production build. The API remains authoritative for permissions. Only appearance preferences and session state are retained in the browser.
