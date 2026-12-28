import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, clearCustomerToken, getConfig } from "../api/client.js";
import PublicNav from "../components/PublicNav.jsx";
import { MethodBadge } from "../components/UiHelpers.jsx";

export default function PortalPreviewPage({ onToast }) {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [liveData, setLiveData] = useState(null);
  const [endpoints, setEndpoints] = useState([]);
  const [sdkKey, setSdkKey] = useState("");
  const [cred, setCred] = useState({ authentication_type: "bearer", header_name: "Authorization", secret: "" });

  const loadPortal = useCallback(async () => {
    if (!getConfig().customerToken) {
      navigate("/signin", { replace: true });
      return;
    }
    try {
      const me = await api.portalMe();
      if (userId && me.customer.id !== userId) {
        navigate(`/portal/${me.customer.id}`, { replace: true });
        return;
      }
      setLiveData(me);
      if (me.portal_state === "approved") {
        const eps = await api.portalEndpoints().catch(() => []);
        setEndpoints(eps);
      }
    } catch {
      clearCustomerToken();
      navigate("/signin", { replace: true });
    }
  }, [navigate, userId]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  if (!liveData) {
    return <div className="auth-shell"><div className="card">Loading your portal...</div></div>;
  }

  const activeState = liveData.portal_state;
  const app = liveData.application;

  async function handleDiscover(e) {
    e.preventDefault();
    try {
      const res = await api.portalDiscover({ integration_key: sdkKey || null });
      onToast(`Discovery finished (${res.status || "ok"})`, "success");
      loadPortal();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleApproveGets() {
    try {
      const res = await api.portalApproveAllGet();
      onToast(`Approved ${res.successful_count || 0} GET endpoints`, "success");
      loadPortal();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleEndpointStatus(id, status) {
    try {
      await api.portalSetEndpointStatus(id, status);
      onToast(`Endpoint ${status}`, "success");
      loadPortal();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleToggleWrite(id, nextVal) {
    try {
      await api.portalSetWritePermission(id, nextVal);
      onToast(`Write permission ${nextVal ? "enabled" : "revoked"}`, "success");
      loadPortal();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleSaveCred(e) {
    e.preventDefault();
    try {
      await api.portalSaveCredentials(cred);
      setCred({ ...cred, secret: "" });
      onToast("Encrypted credentials saved", "success");
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main" style={{ maxWidth: 920 }}>
        <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: 24 }}>{app.name} — Portal</h1>
            <p style={{ color: "var(--muted)", fontSize: 13 }}>
              Signed in as {liveData.customer.email} (User ID: {liveData.customer.id})
            </p>
          </div>
          <div className="actions">
            <button className="btn btn-sm" onClick={loadPortal}>Refresh Status</button>
            <button className="btn btn-danger btn-sm" onClick={() => { clearCustomerToken(); navigate("/signin"); }}>Sign Out</button>
          </div>
        </div>

        {activeState === "pending" && (
          <div className="card">
            <span className="status-pill pending" style={{ marginBottom: 10 }}>Under Review — 24h Window</span>
            <div className="card-title">Your website is waiting for SuperAdmin approval</div>
            <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 14 }}>
              Verification can take up to <strong>24 hours</strong>. Once a SuperAdmin approves your website, refresh this page to unlock API discovery and credentials.
            </p>
            <div className="stats-row">
              <div className="stat-card"><div className="stat-label">Estimated Wait</div><div className="stat-value">Up to 24h</div></div>
              <div className="stat-card"><div className="stat-label">Application ID</div><div className="stat-value" style={{ fontSize: 14 }}>{app.id}</div></div>
              <div className="stat-card"><div className="stat-label">Status</div><div className="stat-value" style={{ fontSize: 16 }}>{app.status}</div></div>
            </div>
          </div>
        )}

        {activeState === "approved" && (
          <>
            <div className="card" style={{ borderColor: "var(--success)" }}>
              <span className="status-pill approved" style={{ marginBottom: 8 }}>Approved</span>
              <div className="card-title">Your website is approved! Complete Stage 2 Setup</div>
              <form onSubmit={handleDiscover} className="form-row" style={{ alignItems: "end" }}>
                <div><label>SDK Integration Key (leave empty for OpenAPI auto-discover)</label><input type="password" value={sdkKey} onChange={(e) => setSdkKey(e.target.value)} placeholder="Optional X-SuperAdmin-Key" /></div>
                <div><button className="btn btn-primary" type="submit" disabled={!liveData}>Sync My APIs</button></div>
              </form>
            </div>

            <div className="card">
              <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <div className="card-title" style={{ marginBottom: 0 }}>Discovered Endpoints ({endpoints.length})</div>
                <button className="btn btn-success btn-sm" onClick={handleApproveGets} disabled={!liveData}>Approve All GET APIs</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Endpoint</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {endpoints.map((ep) => (
                      <tr key={ep.id}>
                        <td><MethodBadge method={ep.method} />{ep.path}</td>
                        <td><span className={`status-pill ${ep.status}`}>{ep.status}</span></td>
                        <td className="actions">
                          {ep.status !== "approved"
                            ? <button className="btn btn-success btn-sm" onClick={() => handleEndpointStatus(ep.id, "approved")} disabled={!liveData}>Approve</button>
                            : <button className="btn btn-danger btn-sm" onClick={() => handleEndpointStatus(ep.id, "disabled")} disabled={!liveData}>Disable</button>}
                          {ep.method !== "GET" && ep.approved && (
                            <button className="btn btn-sm" onClick={() => handleToggleWrite(ep.id, !ep.write_enabled)} disabled={!liveData}>
                              {ep.write_enabled ? "Revoke Write" : "Enable Write"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {!endpoints.length && <tr><td colSpan={3} style={{ color: "var(--muted)" }}>No endpoints synced yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <div className="card-title">API Credentials (Encrypted at Rest)</div>
              <form onSubmit={handleSaveCred} className="form-row" style={{ alignItems: "end" }}>
                <div><label>Auth Type</label><select value={cred.authentication_type} onChange={(e) => setCred({ ...cred, authentication_type: e.target.value })}><option value="bearer">Bearer</option><option value="api_key">API Key</option><option value="basic">Basic</option></select></div>
                <div><label>Header</label><input value={cred.header_name} onChange={(e) => setCred({ ...cred, header_name: e.target.value })} /></div>
                <div><label>Secret / Token</label><input required type="password" value={cred.secret} onChange={(e) => setCred({ ...cred, secret: e.target.value })} placeholder="Paste API key" /></div>
                <div><button className="btn btn-primary" type="submit" disabled={!liveData}>Save Encrypted Key</button></div>
              </form>
            </div>
          </>
        )}

        {activeState === "rejected" && (
          <div className="card" style={{ borderColor: "var(--danger)" }}>
            <span className="status-pill rejected" style={{ marginBottom: 10 }}>Rejected / Disabled</span>
            <div className="card-title">Website Verification Not Approved</div>
            <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 12 }}>
              Your backend URL could not be verified. Please contact SuperAdmin or submit a new application.
            </p>
            <Link className="btn btn-primary btn-sm" to="/signup">Submit New Application</Link>
          </div>
        )}
      </main>
    </div>
  );
}
