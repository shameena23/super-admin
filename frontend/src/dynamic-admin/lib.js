import sample from "./mocks/mock-api-responses.json";
import extra from "./mocks/sample-api-responses.json";

const files = import.meta.glob("./mocks/*-dashboard.json", { eager: true, import: "default" });
export const CONFIGS = Object.fromEntries(Object.values(files).map((c) => [c.dashboard_id, c]));
const MOCK = { ...sample, ...extra };

export const get = (obj, path) => String(path || "").split(".").filter(Boolean).reduce((o, k) => o?.[k], obj);

export const store = {
  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem("da:" + key)) ?? fallback; } catch { return fallback; }
  },
  write(key, value) {
    try { localStorage.setItem("da:" + key, JSON.stringify(value)); } catch { /* storage blocked */ }
  },
};

/** Standalone executor: reads and writes mock data kept in localStorage. */
export async function mockExecute(endpointId, { path_parameters = {}, request_body = null } = {}) {
  await new Promise((r) => setTimeout(r, 150));
  const [base, action] = endpointId.split(":");
  const source = MOCK[base];
  if (!source) throw new Error(`No mock data for "${base}"`);
  let data = store.read("data:" + base, source.data);
  if (action) {
    let items = data.items || [];
    const id = String(path_parameters.id);
    if (action === "create") items = [{ ...request_body, id: Date.now() }, ...items];
    if (action === "update") items = items.map((r) => (String(r.id) === id ? { ...r, ...request_body } : r));
    if (action === "delete") items = items.filter((r) => String(r.id) !== id);
    data = { ...data, items };
    store.write("data:" + base, data);
  }
  return { status: "success", data };
}

/** permissions: null = Company Admin (everything). Otherwise a list of "food.view" or "GET /path". */
export function can(permissions, resource, op, operations) {
  if (!permissions) return true;
  if (permissions.includes(`${resource?.id}.${op}`)) return true;
  const endpoint = resource?.operations?.[op];
  const match = operations?.find((o) => o.id === endpoint);
  return !!match && permissions.includes(`${match.method} ${match.path}`);
}

/** Apply Studio changes on top of a JSON config without altering the original. */
export function applyOverrides(config, o = {}) {
  const order = o.order || [];
  const rank = (w) => (order.includes(w.id) ? order.indexOf(w.id) : order.length);
  const label = (n) => ({
    ...n,
    label: o.labels?.[n.id] || n.label,
    children: n.children?.filter((c) => !o.hiddenModules?.includes(c.id)).map(label),
  });
  return {
    ...config,
    dashboard_name: o.name || config.dashboard_name,
    logo: o.logo || config.logo,
    template: o.template || config.template || "modern",
    theme: { ...config.theme, ...o.theme },
    navigation: (config.navigation || []).filter((n) => !o.hiddenModules?.includes(n.id)).map(label),
    widgets: (config.widgets || [])
      .filter((w) => !o.hiddenWidgets?.includes(w.id))
      .map((w) => (o.bindings?.[w.id] ? { ...w, data_source: { ...w.data_source, endpoint_id: o.bindings[w.id] } } : w))
      .sort((a, b) => rank(a) - rank(b)),
  };
}

export const flatten = (nav = []) => nav.flatMap((n) => [n, ...flatten(n.children)]);
