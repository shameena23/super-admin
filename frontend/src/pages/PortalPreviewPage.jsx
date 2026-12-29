import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, clearCustomerToken, getConfig } from "../api/client.js";
import CredentialsPanel from "../components/CredentialsPanel.jsx";
import OpenApiSyncPanel from "../components/OpenApiSyncPanel.jsx";
import PublicNav from "../components/PublicNav.jsx";
import SdkSetupChecklist from "../components/SdkSetupChecklist.jsx";
import { MethodBadge } from "../components/UiHelpers.jsx";

export default function PortalPreviewPage({ onToast }) {
  const { userId, appId } = useParams();
  const navigate = useNavigate();
  const [liveData, setLiveData] = useState(null);
  const [endpoints, setEndpoints] = useState([]);
  const [credentials, setCredentials] = useState([]);
  const [sdkKey, setSdkKey] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const [epSearch, setEpSearch] = useState("");
  const [epFilter, setEpFilter] = useState("");
  const [openingWorkspace, setOpeningWorkspace] = useState(false);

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
      const targetApp = (me.companies || []).find((c) => c.id === appId) || me.application;
      if (!targetApp) {
        navigate(`/portal/${me.customer.id}`, { replace: true });
        return;
      }
      setLiveData({ ...me, application: targetApp, portal_state: targetApp.portal_state });
      if (targetApp.portal_state === "approved") {
        const [eps, creds] = await Promise.all([
          api.portalEndpoints(targetApp.id).catch(() => []),
          api.portalListCredentials(targetApp.id).catch(() => []),
        ]);
        setEndpoints(eps);
        setCredentials(creds);
      }
    } catch {
      clearCustomerToken();
      navigate("/signin", { replace: true });
    }
  }, [appId, navigate, userId]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  if (!liveData) {
    return <div className="auth-shell"><div className="card">Loading your portal...</div></div>;
  }

  const activeState = liveData.portal_state;
  const app = liveData.application;
  const approvedCount = endpoints.filter((e) => e.status === "approved").length;
  const workspaceUrl = import.meta.env.VITE_COMPANY_WORKSPACE_URL || "http://localhost:5173";

  async function handleOpenWorkspace() {
    setOpeningWorkspace(true);
    const tab = window.open("about:blank", "_blank");
    try {
      const res = await api.portalSyncCompany(app.id);
      const url = res?.workspace_token
        ? `${workspaceUrl}/#/dashboard?sso=${encodeURIComponent(res.workspace_token)}`
        : workspaceUrl;
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (err) {
      if (tab) tab.close();
      onToast(err.message, "error");
    } finally {
      setOpeningWorkspace(false);
    }
  }

  async function handleDiscover(e) {
    e.preventDefault();
    runSync(() => api.portalDiscover({ integration_key: sdkKey || null }, app.id));
  }

  async function runSync(fn) {
    setSyncing(true);
    setSyncError("");
    try {
      const res = await fn();
      if (res.status === "not_found") {
        setSyncError("No OpenAPI documentation found. Try Locked Swagger auth or upload openapi.json.");
        onToast("No OpenAPI documentation found", "error");
      } else {
        onToast(`Synced ${res.registered_count ?? 0} new, ${res.updated_count ?? 0} updated`, "success");
        await loadPortal();
      }
    } catch (err) {
      setSyncError(err.message);
      onToast(err.message, "error");
    } finally {
      setSyncing(false);
    }
  }

  async function handleApproveGets() {
    try {
      const res = await api.portalApproveAllGet(app.id);
      onToast(`Approved ${res.successful_count || 0} GET endpoints`, "success");
      loadPortal();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleEndpointStatus(id, status) {
    try {
      await api.portalSetEndpointStatus(id, status, app.id);
      onToast(`Endpoint ${status}`, "success");
      loadPortal();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleToggleWrite(id, nextVal) {
    try {
      await api.portalSetWritePermission(id, nextVal, app.id);
      onToast(`Write permission ${nextVal ? "enabled" : "revoked"}`, "success");
      loadPortal();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleSaveCred(payload) {
    try {
      await api.portalSaveCredentials(payload, app.id);
      onToast("Encrypted key saved", "success");
      await loadPortal();
      return true;
    } catch (err) {
      onToast(err.message, "error");
      return false;
    }
  }

  async function handleDeleteCred(id) {
    try {
      await api.portalDeleteCredential(id, app.id);
      onToast("Key deleted", "info");
      await loadPortal();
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
            {activeState === "approved" && approvedCount > 0 && (
              <button
                className="btn btn-primary btn-sm"
                onClick={handleOpenWorkspace}
                disabled={openingWorkspace}
              >
                {openingWorkspace ? "Syncing..." : "Open Company Workspace \u2192"}
              </button>
            )}
            <Link className="btn btn-sm" to={`/portal/${liveData.customer.id}`}>&larr; My Businesses</Link>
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
              <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <div className="actions">
                  <span className="status-pill approved">Approved</span>
                  <span className="status-pill pending">
                    Method: {app.integration_method === "manual" ? "SDK Integration" : "OpenAPI / Swagger"}
                  </span>
                </div>
              </div>
              <div className="card-title">
                {app.integration_method === "manual"
                  ? "Step 1: Connect Your SDK & Sync APIs"
                  : "Step 1: Sync Your OpenAPI / Swagger Specification"}
              </div>
              {app.integration_method === "manual" ? (
                <SdkSetupChecklist
                  app={app}
                  sdkKey={sdkKey}
                  onSdkKeyChange={setSdkKey}
                  onDiscover={handleDiscover}
                  syncing={syncing}
                  syncError={syncError}
                  hasEndpoints={endpoints.length > 0}
                  onToast={onToast}
                />
              ) : (
                <OpenApiSyncPanel
                  app={app}
                  syncing={syncing}
                  syncError={syncError}
                  onSyncUrl={(swaggerAuth) => runSync(() => api.portalDiscover({ swagger_auth: swaggerAuth }, app.id))}
                  onImportJson={(spec) => runSync(() => api.portalImportOpenAPI(spec, app.id))}
                  onToast={onToast}
                />
              )}
            </div>

            {endpoints.length > 0 && (
              <>
                <div className="card">
                  <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <div className="card-title" style={{ marginBottom: 0 }}>
                      Step 2: Select &amp; Approve Endpoints ({endpoints.length})
                      <small style={{ color: "var(--muted)", fontWeight: 400, marginLeft: 8 }}>
                        Approved: {endpoints.filter((e) => e.status === "approved").length}
                        {liveData.plan?.max_endpoints ? ` / ${liveData.plan.max_endpoints} (${liveData.plan.name})` : " (Unlimited)"}
                        {" · "}Pending: {endpoints.filter((e) => e.status === "pending").length}
                      </small>
                    </div>
                    <div className="actions">
                      <input style={{ width: 180 }} placeholder="Search path..." value={epSearch} onChange={(e) => setEpSearch(e.target.value)} />
                      <select style={{ width: 130 }} value={epFilter} onChange={(e) => setEpFilter(e.target.value)}>
                        <option value="">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="disabled">Disabled</option>
                      </select>
                      <button className="btn btn-success btn-sm" onClick={handleApproveGets} disabled={!liveData}>Approve All GET APIs</button>
                    </div>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>Endpoint</th><th>Status</th><th>Actions</th></tr></thead>
                      <tbody>
                        {endpoints
                          .filter((ep) => (!epFilter || ep.status === epFilter) && `${ep.method} ${ep.path}`.toLowerCase().includes(epSearch.toLowerCase()))
                          .map((ep) => (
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
                      </tbody>
                    </table>
                  </div>
                </div>

                <CredentialsPanel
                  credentials={credentials}
                  onSave={handleSaveCred}
                  onDelete={handleDeleteCred}
                  disabled={!liveData}
                />
              </>
            )}
          </>
        )}

        {activeState === "rejected" && (
          <div className="card" style={{ borderColor: "var(--danger)" }}>
            <span className="status-pill rejected" style={{ marginBottom: 10 }}>Rejected / Disabled</span>
            <div className="card-title">Website Verification Not Approved</div>
            {app.status_reason && (
              <div className="toast error" style={{ marginBottom: 12 }}>
                <strong>Reason from SuperAdmin:</strong> {app.status_reason}
              </div>
            )}
            <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 12 }}>
              Please review the feedback above, update your backend details, or submit a new application.
            </p>
            <Link className="btn btn-primary btn-sm" to="/signup">Submit New Application</Link>
          </div>
        )}
      </main>
    </div>
  );
}
