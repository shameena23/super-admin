import { useState } from "react";
import { api } from "../api/client.js";
import { CopyButton } from "../components/UiHelpers.jsx";
import CredentialsModal from "./CredentialsModal.jsx";

export default function ApplicationsView({ apps, onRefresh, onToast }) {
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    name: "",
    base_url: "",
    integration_method: "openapi",
    openapi_url: "",
    description: "",
  });
  const [credApp, setCredApp] = useState(null);

  const approvedCount = apps.filter((a) => a.approved).length;

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.createApp({ ...form, openapi_url: form.openapi_url || null });
      setForm({ name: "", base_url: "", integration_method: "openapi", openapi_url: "", description: "" });
      onToast("Application registered", "success");
      onRefresh();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function updateStatus(id, status) {
    try {
      await api.setAppStatus(id, status);
      onToast(`Application ${status}`, status === "approved" ? "success" : "info");
      onRefresh();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteApp(id);
      onToast("Application deleted", "info");
      onRefresh();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  return (
    <>
      <div className="stats-row">
        <div className="stat-card"><div className="stat-label">Total Applications</div><div className="stat-value">{apps.length}</div></div>
        <div className="stat-card"><div className="stat-label">Approved</div><div className="stat-value">{approvedCount}</div></div>
        <div className="stat-card"><div className="stat-label">Pending / Disabled</div><div className="stat-value">{apps.length - approvedCount}</div></div>
      </div>

      <div className="card">
        <div className="card-title">Register New Application</div>
        <form onSubmit={handleCreate}>
          <div className="form-row">
            <div><label>Name</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Foodora" /></div>
            <div><label>Base URL</label><input required value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} placeholder="http://localhost:8001" /></div>
            <div>
              <label>Integration Method</label>
              <select value={form.integration_method} onChange={(e) => setForm({ ...form, integration_method: e.target.value })}>
                <option value="openapi">OpenAPI</option>
                <option value="manual">Manual</option>
              </select>
            </div>
            <div><label>OpenAPI URL</label><input value={form.openapi_url} onChange={(e) => setForm({ ...form, openapi_url: e.target.value })} placeholder="http://localhost:8001/openapi.json" /></div>
          </div>
          <div className="form-row">
            <div><label>Description</label><input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional description" /></div>
          </div>
          <button className="btn btn-primary" type="submit">Register Application</button>
        </form>
      </div>

      <div className="card">
        <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>Registered Applications</div>
          <input style={{ maxWidth: 240 }} placeholder="Search apps..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Base URL</th><th>Method</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {apps.filter((a) => a.name.toLowerCase().includes(search.toLowerCase()) || a.base_url.toLowerCase().includes(search.toLowerCase())).map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.name}</strong><br />
                    <small style={{ color: "var(--muted)" }}>{a.id}</small> <CopyButton text={a.id} label="Copy ID" onToast={onToast} />
                  </td>
                  <td>{a.base_url}</td>
                  <td>{a.integration_method}</td>
                  <td><span className={`status-pill ${a.approved ? "approved" : a.status}`}>{a.approved ? "approved" : a.status}</span></td>
                  <td className="actions">
                    {!a.approved
                      ? <button className="btn btn-success btn-sm" onClick={() => updateStatus(a.id, "approved")}>Approve</button>
                      : <button className="btn btn-sm" onClick={() => updateStatus(a.id, "disabled")}>Disable</button>}
                    <button className="btn btn-sm" onClick={() => setCredApp(a)}>Credentials</button>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(a.id)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!apps.length && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>No applications registered yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {credApp && <CredentialsModal app={credApp} onClose={() => setCredApp(null)} onToast={onToast} />}
    </>
  );
}
