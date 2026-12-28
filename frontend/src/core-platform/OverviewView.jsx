import { useEffect, useState } from "react";
import { api } from "../api/client.js";

export default function OverviewView({ apps, selectedAppId, onSelectApp, onRefresh, onToast }) {
  const [summary, setSummary] = useState({ total: 0, approved: 0, pending: 0, disabled: 0, rejected: 0 });
  const [logs, setLogs] = useState({ total: 0, logs: [] });

  useEffect(() => {
    if (!selectedAppId) return;
    api.endpointSummary(selectedAppId).then(setSummary).catch(() => {});
    api.auditLogs(selectedAppId, "").then(setLogs).catch(() => {});
  }, [selectedAppId]);

  const pendingApps = apps.filter((a) => !a.approved);
  const totalEp = summary.total || 1;
  const okLogs = logs.logs.filter((l) => l.success).length;
  const successRate = logs.logs.length ? Math.round((okLogs / logs.logs.length) * 100) : 100;
  const avgMs = logs.logs.length
    ? (logs.logs.reduce((acc, l) => acc + (l.duration_ms || 0), 0) / logs.logs.length).toFixed(1)
    : "0.0";

  async function quickApprove(id) {
    try {
      await api.setAppStatus(id, "approved");
      onToast("Application approved", "success");
      onRefresh();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  return (
    <>
      <div className="stats-row">
        <div className="stat-card"><div className="stat-label">Total Apps</div><div className="stat-value">{apps.length}</div></div>
        <div className="stat-card"><div className="stat-label">Pending Approval</div><div className="stat-value">{pendingApps.length}</div></div>
        <div className="stat-card"><div className="stat-label">API Success Rate</div><div className="stat-value">{successRate}%</div></div>
        <div className="stat-card"><div className="stat-label">Avg Latency</div><div className="stat-value">{avgMs} ms</div></div>
      </div>

      {!!apps.length && (
        <div className="card">
          <div className="form-row" style={{ alignItems: "end" }}>
            <div>
              <label>Governance Breakdown for Application</label>
              <select value={selectedAppId || ""} onChange={(e) => onSelectApp(e.target.value)}>
                {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="progress-track">
            <div className="bar-approved" style={{ width: `${(summary.approved / totalEp) * 100}%` }} />
            <div className="bar-pending" style={{ width: `${(summary.pending / totalEp) * 100}%` }} />
            <div className="bar-disabled" style={{ width: `${((summary.disabled + summary.rejected) / totalEp) * 100}%` }} />
          </div>
          <small style={{ color: "var(--muted)" }}>
            Approved: {summary.approved} | Pending: {summary.pending} | Disabled/Rejected: {summary.disabled + summary.rejected}
          </small>
        </div>
      )}

      <div className="card">
        <div className="card-title">Pending Approvals Queue ({pendingApps.length})</div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Application</th><th>Base URL</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {pendingApps.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.name}</strong></td>
                  <td>{a.base_url}</td>
                  <td><span className="status-pill pending">{a.status}</span></td>
                  <td><button className="btn btn-success btn-sm" onClick={() => quickApprove(a.id)}>Approve Now</button></td>
                </tr>
              ))}
              {!pendingApps.length && <tr><td colSpan={4} style={{ color: "var(--muted)" }}>All registered applications are approved.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
