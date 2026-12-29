// Standalone preview only. Not imported by the real app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import ConnectedDynamicAdmin from "../ConnectedDynamicAdmin.jsx";
import { CONFIGS } from "../lib.js";

function Preview() {
  const [company, setCompany] = useState("foodora");
  const [role, setRole] = useState("admin");
  const config = CONFIGS[company];
  const resources = config.resources || [];
  const first = resources[0]?.id;
  const permissions = role === "admin" ? null
    : role === "viewer" ? resources.map((r) => `${r.id}.view`)
    : [`${first}.view`, `${first}.create`, `${first}.update`];
  const toolbar = (
    <>
      <select aria-label="Preview company" value={company} onChange={(e) => { setCompany(e.target.value); location.hash = "#/dynamic-admin"; }}>
        {Object.values(CONFIGS).map((c) => <option key={c.dashboard_id} value={c.dashboard_id}>{c.dashboard_name}</option>)}
      </select>
      <select aria-label="Preview role (dev only)" value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="admin">Company Admin</option><option value="viewer">Viewer employee</option><option value="editor">Department editor</option>
      </select>
    </>
  );
  return (
    <Routes>
      <Route path="/dynamic-admin/*" element={<ConnectedDynamicAdmin key={company} companyId={`demo-${company}`} config={config} permissions={permissions} toolbar={toolbar}
        departments={[{ id: "operations", name: "Operations" }]} departmentId={role === "editor" ? "operations" : null}
        user={role === "admin" ? "Company Admin" : "Mock employee"} />} />
      <Route path="*" element={<Navigate to="/dynamic-admin" replace />} />
    </Routes>
  );
}

createRoot(document.getElementById("root")).render(<HashRouter><Preview /></HashRouter>);
