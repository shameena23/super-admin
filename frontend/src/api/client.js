const STORAGE_URL = "sa_base_url";
const STORAGE_PLATFORM_URL = "sa_platform_url";
const STORAGE_KEY = "sa_admin_key";
const STORAGE_CUSTOMER_TOKEN = "sa_customer_token";

export function getConfig() {
  return {
    baseUrl: (localStorage.getItem(STORAGE_URL) || "http://localhost:8000").replace(/\/+$/, ""),
    platformUrl: (localStorage.getItem(STORAGE_PLATFORM_URL) || "http://localhost:8000").replace(/\/+$/, ""),
    adminKey: localStorage.getItem(STORAGE_KEY) || "",
    customerToken: localStorage.getItem(STORAGE_CUSTOMER_TOKEN) || "",
  };
}

export function saveConfig(baseUrl, adminKey, platformUrl) {
  localStorage.setItem(STORAGE_URL, baseUrl.trim().replace(/\/+$/, ""));
  if (platformUrl) localStorage.setItem(STORAGE_PLATFORM_URL, platformUrl.trim().replace(/\/+$/, ""));
  localStorage.setItem(STORAGE_KEY, adminKey.trim());
}

export function saveCustomerToken(token) {
  localStorage.setItem(STORAGE_CUSTOMER_TOKEN, token);
}

export function clearCustomerToken() {
  localStorage.removeItem(STORAGE_CUSTOMER_TOKEN);
}

export function clearAdminKey() {
  localStorage.removeItem(STORAGE_KEY);
}

async function request(path, options = {}, authMode = "admin") {
  const { baseUrl, platformUrl, adminKey, customerToken } = getConfig();
  const root = authMode === "platform" || authMode === "customer" ? platformUrl : baseUrl;
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (authMode === "admin" && adminKey) headers["X-Admin-Key"] = adminKey;
  if (authMode === "customer" && customerToken) headers["Authorization"] = `Bearer ${customerToken}`;

  const res = await fetch(`${root}${path}`, { ...options, headers });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    const detail = data?.detail;
    const msg = typeof detail === "string"
      ? detail
      : Array.isArray(detail)
        ? detail.map((d) => `${d.loc?.slice(-1)[0] || "field"}: ${d.msg}`).join(", ")
        : detail?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

export const api = {
  healthDb: () => request("/health/database"),
  onboardRegister: (body) => request("/api/onboarding/register", { method: "POST", body: JSON.stringify(body) }, "platform"),
  portalLogin: (body) => request("/api/portal/login", { method: "POST", body: JSON.stringify(body) }, "platform"),
  portalMe: () => request("/api/portal/me", {}, "customer"),
  portalCreateCompany: (body) => request("/api/portal/companies", { method: "POST", body: JSON.stringify(body) }, "customer"),
  portalUpdateProfile: (body) => request("/api/portal/profile", { method: "PATCH", body: JSON.stringify(body) }, "customer"),
  portalChangePlan: (plan_tier, keep_company_ids = null) => request("/api/portal/plan", { method: "POST", body: JSON.stringify({ plan_tier, keep_company_ids }) }, "customer"),
  portalDiscover: (body, appId) => request(`/api/portal/discover${appId ? `?app_id=${appId}` : ""}`, { method: "POST", body: JSON.stringify(body) }, "customer"),
  portalImportOpenAPI: (specification, appId) => request(`/api/portal/import-openapi${appId ? `?app_id=${appId}` : ""}`, { method: "POST", body: JSON.stringify({ specification }) }, "customer"),
  portalEndpoints: (appId) => request(`/api/portal/endpoints${appId ? `?app_id=${appId}` : ""}`, {}, "customer"),
  portalApproveAllGet: (appId) => request(`/api/portal/endpoints/approve-all-get${appId ? `?app_id=${appId}` : ""}`, { method: "POST" }, "customer"),
  portalSetEndpointStatus: (id, status, appId) => request(`/api/portal/endpoints/${id}/status${appId ? `?app_id=${appId}` : ""}`, { method: "PATCH", body: JSON.stringify({ status, reason: "Updated in Customer Portal" }) }, "customer"),
  portalSetWritePermission: (id, write_enabled, appId) => request(`/api/portal/endpoints/${id}/write-permission${appId ? `?app_id=${appId}` : ""}`, { method: "PATCH", body: JSON.stringify({ write_enabled, reason: "Updated in Customer Portal" }) }, "customer"),
  portalListCredentials: (appId) => request(`/api/portal/credentials${appId ? `?app_id=${appId}` : ""}`, {}, "customer"),
  portalSaveCredentials: (body, appId) => request(`/api/portal/credentials${appId ? `?app_id=${appId}` : ""}`, { method: "PUT", body: JSON.stringify(body) }, "customer"),
  portalDeleteCredential: (id, appId) => request(`/api/portal/credentials/${id}${appId ? `?app_id=${appId}` : ""}`, { method: "DELETE" }, "customer"),
  portalSyncCompany: (appId) => request(`/api/portal/sync-company${appId ? `?app_id=${appId}` : ""}`, { method: "POST" }, "customer"),
  portalWorkspaceOps: () => request("/api/portal/workspace/operations", {}, "customer"),
  portalExecuteEndpoint: (id, body) => request(`/api/portal/workspace/execute/${id}`, { method: "POST", body: JSON.stringify(body) }, "customer"),
  listApps: () => request("/api/applications/"),
  createApp: (body) => request("/api/applications/", { method: "POST", body: JSON.stringify(body) }),
  setAppStatus: (id, status, reason = "") => request(`/api/applications/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, reason }) }),
  deleteApp: (id) => request(`/api/applications/${id}`, { method: "DELETE" }),

  getCredentials: (appId) => request(`/api/credentials/${appId}`),
  saveCredentials: (appId, body) => request(`/api/credentials/${appId}`, { method: "PUT", body: JSON.stringify(body) }),

  listEndpoints: (appId, status) => request(`/api/endpoints/${appId}${status ? `?status=${status}` : ""}`),
  endpointSummary: (appId) => request(`/api/endpoints/${appId}/summary`),
  createEndpoint: (body) => request("/api/endpoints/", { method: "POST", body: JSON.stringify(body) }),
  setEndpointStatus: (id, status, reason = "") => request(`/api/endpoints/${id}/status`, { method: "PATCH", body: JSON.stringify({ status, reason }) }),
  setWritePermission: (id, write_enabled, reason) => request(`/api/endpoints/${id}/write-permission`, { method: "PATCH", body: JSON.stringify({ write_enabled, reason }) }),
  setBodylessPermission: (id, bodyless_allowed, reason) => request(`/api/endpoints/${id}/bodyless-permission`, { method: "PATCH", body: JSON.stringify({ bodyless_allowed, reason }) }),

  unifiedDiscover: (body) => request("/api/unified-discovery/", { method: "POST", body: JSON.stringify(body) }),
  importOpenAPI: (body) => request("/api/import/openapi", { method: "POST", body: JSON.stringify(body) }),
  importPostman: (body) => request("/api/import/postman", { method: "POST", body: JSON.stringify(body) }),
  networkDiscover: (body) => request("/api/discovery/network", { method: "POST", body: JSON.stringify(body) }),

  executeGet: (id) => request(`/api/connector/execute/${id}`),
  executePost: (id, body) => request(`/api/connector/execute/${id}`, { method: "POST", body: JSON.stringify(body) }),
  auditLogs: (appId, success) => request(`/api/audit-logs/${appId}${success !== "" ? `?success=${success}` : ""}`),
};
