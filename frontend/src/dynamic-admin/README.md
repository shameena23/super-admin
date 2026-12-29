# Dynamic Admin (Member 2)

## Standalone preview
From `frontend/` (needs the team app's package.json, on `feat/api-integration` today):

    npm install
    npx vite

Open http://localhost:3000/src/dynamic-admin/dev/index.html
Use the header dropdowns to switch company and role.

The preview saves to the backend, so start that first (from `backend/`, PowerShell):

    $env:ADMIN_CONFIG_DEMO="1"
    python dev_member2.py

## Integration
    <Route path="/dynamic-admin/*" element={<DynamicAdmin ... />} />

| Prop | Meaning |
|---|---|
| `config` | Panel JSON (see `mocks/`) |
| `approvedOperations` | Result of `GET /api/business/operations` |
| `executeOperation(id, {path_parameters, query_parameters, request_body})` | Wire to `POST /api/business/execute/{id}`. `executeOperationFn` also works |
| `permissions` | `null` = Company Admin; else `"resource.view"` or `"GET /path"` strings |
| `onSaveConfig(panelConfig)` | Persist a published panel |
| `savedPanels`, `departments`, `departmentId`, `user`, `basePath`, `toolbar` | Optional |

## Sample data
StyleHub and QuickMart are samples written for testing; they were not supplied.
`resources` was added to the Foodora and UniBridge JSON to describe tables, forms and operations.

## Not done / to confirm
- Not connected to the live Company Management API. Response envelope and path parameter names
  (`id` is assumed) need checking against real endpoints.
- Without `onSaveConfig`, panels are saved only in this browser. `ConnectedDynamicAdmin.jsx`
  saves them to `backend/admin_config`; it needs a `companyId` prop.
- Company Management links (Employees, Groups, Monitoring, Settings) must be added as
  navigation entries with `href`; they are shown to Company Admin only.
