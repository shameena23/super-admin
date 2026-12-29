const API = (import.meta.env?.VITE_ADMIN_CONFIG_URL || "http://localhost:8003/api/admin-config").replace(/\/+$/, "");

async function call(path, method = "GET", body) {
  const token = globalThis.sessionStorage?.getItem("cm_sso_token");
  const res = await fetch(API + path, {
    method,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.status === 204 ? null : res.json();
}

/** Published Studio changes, keyed by panel id: { main: {...}, <groupId>: {...} }. */
export async function loadPanels(companyId) {
  const rows = await call(`/${encodeURIComponent(companyId)}`);
  return Object.fromEntries(
    rows.filter((r) => r.is_published).map((r) => [r.group_id || "main", r.branding.overrides || {}]),
  );
}

/** Use as onSaveConfig: saves the panel, then publishes it. */
export const saveConfig = (companyId) => async ({ panel_id, overrides, config }) => {
  const main = panel_id === "main";
  const target = { panel_type: main ? "admin" : "department", group_id: main ? null : panel_id };
  const path = `/${encodeURIComponent(companyId)}`;
  await call(path, "PUT", {
    ...target,
    template: config.template || "modern",
    branding: {
      dashboard_name: config.dashboard_name,
      theme: config.theme,
      // An uploaded logo is already in overrides; storing it twice can exceed the size limit.
      logo: overrides.logo ? undefined : config.logo,
      overrides,
    },
    sidebar: config.navigation,
    widgets: config.widgets,
    resources: config.resources || [],
  });
  await call(`${path}/publish`, "POST", target);
};
