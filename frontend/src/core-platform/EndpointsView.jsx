import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import { MethodBadge } from "../components/UiHelpers.jsx";

export default function EndpointsView({ apps, selectedAppId, onSelectApp, onToast }) {
  const [endpoints, setEndpoints] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [summary, setSummary] = useState({ total: 0, approved: 0, pending: 0, rejected: 0, disabled: 0 });
  const [form, setForm] = useState({ name: "", method: "GET", path: "", authentication_type: "none" });

  async function load(appId) {
    if (!appId) return;
    try {
      const [eps, sum] = await Promise.all([api.listEndpoints(appId), api.endpointSummary(appId)]);
      setEndpoints(eps);
      setSummary(sum);
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  useEffect(() => {
    load(selectedAppId);
  }, [selectedAppId]);

  if (!apps.length) return <div className="card">Register an application first to manage its endpoints.</div>;

  async function handleCreate(e) {
    e.preventDefault();
    try {
      await api.createEndpoint({ application_id: selectedAppId, ...form });
      setForm({ name: "", method: "GET", path: "", authentication_type: "none" });
      onToast("Endpoint added", "success");
      load(selectedAppId);
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function runAndReload(fn, msg) {
    try {
      await fn();
      onToast(msg, "success");
      load(selectedAppId);
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  return (
    <>
      <div className="card">
        <label>Select Application</label>
        <select value={selectedAppId || ""} onChange={(e) => onSelectApp(e.target.value)}>
          {apps.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.base_url})</option>)}
        </select>
      </div>

      <div className="stats-row">
        <div className="stat-card"><div className="stat-label">Total</div><div className="stat-value">{summary.total}</div></div>
        <div className="stat-card"><div className="stat-label">Approved</div><div className="stat-value">{summary.approved}</div></div>
        <div className="stat-card"><div className="stat-label">Pending</div><div className="stat-value">{summary.pending}</div></div>
        <div className="stat-card"><div className="stat-label">Disabled / Rejected</div><div className="stat-value">{summary.disabled + summary.rejected}</div></div>
      </div>

      <div className="card">
        <div className="card-title">Register Endpoint Manually</div>
        <form onSubmit={handleCreate}>
          <div className="form-row">
            <div><label>Name</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Get Users" /></div>
            <div><label>Method</label><select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option>GET</option><option>POST</option><option>PUT</option><option>PATCH</option><option>DELETE</option></select></div>
            <div><label>Path</label><input required value={form.path} onChange={(e) => setForm({ ...form, path: e.target.value })} placeholder="/api/users" /></div>
            <div><label>Auth</label><select value={form.authentication_type} onChange={(e) => setForm({ ...form, authentication_type: e.target.value })}><option value="none">none</option><option value="bearer">bearer</option><option value="api_key">api_key</option><option value="basic">basic</option></select></div>
          </div>
          <button className="btn btn-primary btn-sm" type="submit">Add Endpoint</button>
        </form>
      </div>

      <div className="card">
        <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div className="card-title" style={{ marginBottom: 0 }}>Endpoints ({endpoints.length})</div>
          <div className="actions">
            <input style={{ width: 200 }} placeholder="Filter path or name..." value={search} onChange={(e) => setSearch(e.target.value)} />
            <select style={{ width: 140 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="disabled">Disabled</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Endpoint</th><th>Auth</th><th>Status</th><th>Write / Bodyless</th><th>Actions</th></tr></thead>
            <tbody>
              {endpoints.filter((ep) => (!statusFilter || ep.status === statusFilter) && (`${ep.method} ${ep.path} ${ep.name}`).toLowerCase().includes(search.toLowerCase())).map((ep) => (
                <tr key={ep.id}>
                  <td><MethodBadge method={ep.method} /><strong>{ep.path}</strong><br /><small style={{ color: "var(--muted)" }}>{ep.name}</small></td>
                  <td>{ep.authentication_type}</td>
                  <td><span className={`status-pill ${ep.status}`}>{ep.status}</span></td>
                  <td>{ep.method === "GET" ? "-" : `Write: ${ep.write_enabled ? "ON" : "OFF"} | Bodyless: ${ep.bodyless_allowed ? "ON" : "OFF"}`}</td>
                  <td className="actions">
                    {ep.status !== "approved"
                      ? <button className="btn btn-success btn-sm" onClick={() => runAndReload(() => api.setEndpointStatus(ep.id, "approved", "Approved in Core Platform"), "Endpoint approved")}>Approve</button>
                      : <button className="btn btn-danger btn-sm" onClick={() => runAndReload(() => api.setEndpointStatus(ep.id, "disabled", "Disabled in Core Platform"), "Endpoint disabled")}>Disable</button>}
                    {ep.status === "pending" && <button className="btn btn-danger btn-sm" onClick={() => runAndReload(() => api.setEndpointStatus(ep.id, "rejected", "Rejected"), "Endpoint rejected")}>Reject</button>}
                    {ep.method !== "GET" && ep.approved && (
                      <button className="btn btn-sm" onClick={() => runAndReload(() => api.setWritePermission(ep.id, !ep.write_enabled, "Admin toggle"), "Write permission updated")}>
                        {ep.write_enabled ? "Revoke Write" : "Enable Write"}
                      </button>
                    )}
                    {ep.method !== "GET" && ep.write_enabled && (
                      <button className="btn btn-sm" onClick={() => runAndReload(() => api.setBodylessPermission(ep.id, !ep.bodyless_allowed, "Admin toggle"), "Bodyless updated")}>
                        {ep.bodyless_allowed ? "Disallow Bodyless" : "Allow Bodyless"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!endpoints.length && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>No endpoints registered.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
