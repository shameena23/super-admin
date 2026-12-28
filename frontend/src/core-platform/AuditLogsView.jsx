import { useEffect, useState } from "react";
import { api } from "../api/client.js";

export default function AuditLogsView({ apps, selectedAppId, onSelectApp, onToast }) {
  const [filter, setFilter] = useState("");
  const [data, setData] = useState({ total: 0, logs: [] });

  useEffect(() => {
    if (!selectedAppId) return;
    api.auditLogs(selectedAppId, filter)
      .then(setData)
      .catch((err) => onToast(err.message, "error"));
  }, [selectedAppId, filter]);

  if (!apps.length) return <div className="card">No applications registered yet.</div>;

  return (
    <>
      <div className="card">
        <div className="form-row">
          <div>
            <label>Application</label>
            <select value={selectedAppId || ""} onChange={(e) => onSelectApp(e.target.value)}>
              {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label>Filter</label>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All</option>
              <option value="true">Success Only</option>
              <option value="false">Failed Only</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">Execution Audit Logs ({data.total})</div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Time</th><th>Method</th><th>Endpoint ID</th><th>Status</th><th>Duration</th><th>Error</th></tr></thead>
            <tbody>
              {data.logs.map((l) => (
                <tr key={l.id}>
                  <td><small>{l.created_at}</small></td>
                  <td>{l.method}</td>
                  <td><small>{l.endpoint_id}</small></td>
                  <td><span className={`status-pill ${l.success ? "approved" : "rejected"}`}>{l.success ? "OK" : "FAIL"} ({l.status_code ?? "-"})</span></td>
                  <td>{l.duration_ms} ms</td>
                  <td>{l.error_code || "-"}</td>
                </tr>
              ))}
              {!data.logs.length && <tr><td colSpan={6} style={{ color: "var(--muted)" }}>No audit logs recorded yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
