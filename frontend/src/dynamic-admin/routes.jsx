import { useState } from "react";
import { Route, Routes, useParams } from "react-router-dom";
import DynamicAdminLayout from "./DynamicAdminLayout.jsx";
import Dashboard from "./dashboard/Dashboard.jsx";
import DynamicResourcePage from "./business-pages/DynamicResourcePage.jsx";
import Studio from "./studio/Studio.jsx";
import { CONFIGS, applyOverrides, can, mockExecute, store } from "./lib.js";
import "./styles.css";

function Page({ config, flat, shared }) {
  const { page } = useParams();
  const node = flat(config.navigation).find((n) => n.id === page);
  const resource = config.resources?.find((r) => r.id === page);
  if (!node) return <p className="da-muted">You do not have access to this page.</p>;
  if (!resource) return <p className="da-muted">No data is configured for {node.label} yet.</p>;
  return <DynamicResourcePage key={config.dashboard_id + page} resource={{ ...resource, label: node.label }} {...shared} />;
}

/**
 * Mount at `${basePath}/*` inside the app's router.
 * permissions: null/undefined = Company Admin. departments: [{id, name}] for department panels.
 */
export default function DynamicAdmin({
  config = CONFIGS.foodora, approvedOperations = [], executeOperation, executeOperationFn,
  permissions = null, onSaveConfig, departments = [], departmentId = null,
  savedPanels, user = "Company Admin", basePath = "/dynamic-admin", toolbar,
}) {
  const execute = executeOperation || executeOperationFn || mockExecute;
  const key = "panels:" + config.dashboard_id;
  const [panels, setPanels] = useState(() => savedPanels || store.read(key, {}));
  const [drafts, setDrafts] = useState({});
  const [editing, setEditing] = useState(departmentId || "main");
  const [status, setStatus] = useState("");
  const panelId = departmentId || "main";
  const view = applyOverrides(config, { ...panels.main, ...panels[panelId] });

  const visible = (nodes) => nodes.flatMap((n) => {
    if (n.children) {
      const children = visible(n.children);
      return children.length ? [{ ...n, children }] : [];
    }
    const resource = config.resources?.find((r) => r.id === n.id);
    const ok = n.id === "overview" || !permissions || (resource && can(permissions, resource, "view", approvedOperations));
    return ok ? [n] : [];
  });
  const flat = (nodes) => nodes.flatMap((n) => [n, ...flat(n.children || [])]);
  const navigation = visible(view.navigation);
  const allowedView = { ...view, navigation };

  // A widget is shown only if its data source belongs to a resource the user may view.
  const widgets = view.widgets.filter((w) => !permissions || config.resources?.some((r) =>
    (r.operations.view === w.data_source.endpoint_id || r.widgets?.includes(w.id)) && can(permissions, r, "view", approvedOperations)));

  const admin = !permissions;
  const items = admin ? [...navigation, { id: "studio", label: "Studio", icon: "✎" }] : navigation;
  const draft = drafts[editing] ?? panels[editing] ?? {};

  async function save() {
    const panelConfig = { panel_id: editing, dashboard_id: config.dashboard_id, overrides: draft, config: applyOverrides(config, editing === "main" ? draft : { ...panels.main, ...draft }) };
    setStatus("Saving…");
    try {
      await onSaveConfig?.(panelConfig);
      const next = { ...panels, [editing]: draft };
      setPanels(next);
      store.write(key, next);
      setStatus("Saved and published.");
    } catch (e) {
      setStatus("Save failed: " + e.message);
    }
  }

  const shared = { execute, permissions, operations: approvedOperations };
  const dashboard = <Dashboard widgets={widgets} execute={execute} />;
  // While in the Studio, the whole shell previews the draft.
  const shell = (content, look) => (
    <DynamicAdminLayout config={look} items={items} base={basePath} user={user} toolbar={toolbar}>{content}</DynamicAdminLayout>
  );
  const preview = applyOverrides(config, draft);

  return (
    <Routes>
      <Route index element={shell(dashboard, allowedView)} />
      <Route path="overview" element={shell(dashboard, allowedView)} />
      {admin && <Route path="studio" element={shell(
        <>
          <Studio config={config} draft={draft} setDraft={(d) => { setStatus(""); setDrafts({ ...drafts, [editing]: d }); }}
            operations={approvedOperations} departments={departments} panelId={editing} setPanelId={setEditing} onSave={save} status={status} />
          <h2>Live preview</h2>
          <Dashboard widgets={preview.widgets} execute={execute} />
        </>, preview)} />}
      <Route path=":page" element={shell(<Page config={allowedView} flat={flat} shared={shared} />, allowedView)} />
    </Routes>
  );
}
