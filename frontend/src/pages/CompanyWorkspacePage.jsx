import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, clearCustomerToken, getConfig } from "../api/client.js";
import { MethodBadge } from "../components/UiHelpers.jsx";

export default function CompanyWorkspacePage({ onToast }) {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [resources, setResources] = useState({});
  const [activeResource, setActiveResource] = useState("");
  const [selectedEp, setSelectedEp] = useState(null);
  const [pathParams, setPathParams] = useState("{}");
  const [queryParams, setQueryParams] = useState("{}");
  const [reqBody, setReqBody] = useState("");
  const [output, setOutput] = useState("Select an operation and click Execute.");

  const loadWorkspace = useCallback(async () => {
    if (!getConfig().customerToken) return navigate("/signin", { replace: true });
    try {
      const profile = await api.portalMe();
      if (userId && profile.customer.id !== userId) {
        return navigate(`/company-admin/${profile.customer.id}`, { replace: true });
      }
      if (profile.portal_state !== "approved") {
        return navigate(`/portal/${profile.customer.id}`, { replace: true });
      }
      setMe(profile);
      const ws = await api.portalWorkspaceOps();
      const resMap = ws.resources || {};
      setResources(resMap);
      const firstKey = Object.keys(resMap)[0] || "";
      setActiveResource((prev) => (prev && resMap[prev] ? prev : firstKey));
      setSelectedEp((prev) => prev || resMap[firstKey]?.[0] || null);
    } catch {
      clearCustomerToken();
      navigate("/signin", { replace: true });
    }
  }, [navigate, userId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  if (!me) {
    return <div className="auth-shell"><div className="card">Loading Company Workspace...</div></div>;
  }

  const resourceKeys = Object.keys(resources);
  const ops = resources[activeResource] || [];

  async function handleExecute(e) {
    e.preventDefault();
    if (!selectedEp) return;
    try {
      const res = await api.portalExecuteEndpoint(selectedEp.id, {
        path_parameters: JSON.parse(pathParams || "{}"),
        query_parameters: JSON.parse(queryParams || "{}"),
        request_body: reqBody.trim() ? JSON.parse(reqBody) : null,
      });
      setOutput(JSON.stringify(res, null, 2));
      onToast("API executed", "success");
    } catch (err) {
      setOutput(`Error: ${err.message}`);
      onToast(err.message, "error");
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-dot" />
          <div>
            <div className="brand-title">{me.application.name}</div>
            <div className="brand-sub">Company Workspace</div>
          </div>
        </div>
        <nav className="nav-list">
          {resourceKeys.map((key) => (
            <button
              key={key}
              className={`nav-item ${activeResource === key ? "active" : ""}`}
              onClick={() => { setActiveResource(key); setSelectedEp(resources[key]?.[0] || null); }}
            >
              {key} ({resources[key].length})
            </button>
          ))}
          {!resourceKeys.length && <div style={{ color: "var(--muted)", fontSize: 13 }}>No approved APIs yet.</div>}
        </nav>
        <div className="sidebar-footer">
          <Link className="btn btn-sm" style={{ width: "100%", textAlign: "center" }} to={`/portal/${me.customer.id}`}>
            &larr; Setup Portal
          </Link>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <h1>{activeResource ? `Resource: ${activeResource}` : "Company Workspace"}</h1>
          <div className="actions">
            <span style={{ color: "var(--muted)", fontSize: 13 }}>{me.customer.email}</span>
            <button className="btn btn-danger btn-sm" onClick={() => { clearCustomerToken(); navigate("/signin"); }}>
              Sign Out
            </button>
          </div>
        </header>

        <main className="content">
          <div className="card">
            <div className="card-title">Approved Operations</div>
            <div className="actions">
              {ops.map((ep) => (
                <button
                  key={ep.id}
                  className={`btn btn-sm ${selectedEp?.id === ep.id ? "btn-primary" : ""}`}
                  onClick={() => setSelectedEp(ep)}
                >
                  <MethodBadge method={ep.method} />{ep.path}
                </button>
              ))}
              {!ops.length && <span style={{ color: "var(--muted)", fontSize: 13 }}>Approve endpoints in Setup Portal first.</span>}
            </div>
          </div>

          {selectedEp && (
            <div className="card">
              <div className="card-title"><MethodBadge method={selectedEp.method} />{selectedEp.path} — {selectedEp.name}</div>
              <form onSubmit={handleExecute}>
                <div className="form-row">
                  <div><label>Path Parameters (JSON)</label><textarea value={pathParams} onChange={(e) => setPathParams(e.target.value)} /></div>
                  <div><label>Query Parameters (JSON)</label><textarea value={queryParams} onChange={(e) => setQueryParams(e.target.value)} /></div>
                </div>
                {selectedEp.method !== "GET" && (
                  <div className="form-row">
                    <div><label>Request Body (JSON)</label><textarea value={reqBody} onChange={(e) => setReqBody(e.target.value)} placeholder="{}" /></div>
                  </div>
                )}
                <button className="btn btn-primary" type="submit">Execute Operation</button>
              </form>
            </div>
          )}

          <div className="card">
            <div className="card-title">Live Response</div>
            <pre className="code-box">{output}</pre>
          </div>
        </main>
      </div>
    </div>
  );
}
