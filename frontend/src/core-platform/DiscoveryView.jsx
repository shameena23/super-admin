import { useState } from "react";
import { api } from "../api/client.js";

const TABS = [
  ["unified", "Unified Discovery (SDK / OpenAPI)"],
  ["openapi", "OpenAPI JSON Import"],
  ["postman", "Postman Collection Import"],
  ["network", "Network Discovery"],
];

export default function DiscoveryView({ apps, selectedAppId, onSelectApp, onToast }) {
  const [tab, setTab] = useState("unified");
  const [output, setOutput] = useState("Run a discovery or import action to see results.");
  const [backendUrl, setBackendUrl] = useState("");
  const [integrationKey, setIntegrationKey] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [frontendUrl, setFrontendUrl] = useState("http://localhost:3000");
  const [duration, setDuration] = useState(20);

  async function runAction(fn) {
    setOutput("Running...");
    try {
      const res = await fn();
      setOutput(JSON.stringify(res, null, 2));
      onToast("Completed", "success");
    } catch (err) {
      setOutput(`Error: ${err.message}`);
      onToast(err.message, "error");
    }
  }

  return (
    <>
      <div className="tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={`btn tab-btn ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>

      <div className="card">
        {tab === "unified" && (
          <form onSubmit={(e) => { e.preventDefault(); runAction(() => api.unifiedDiscover(integrationKey ? { backend_url: backendUrl, integration_key: integrationKey } : { backend_url: backendUrl })); }}>
            <div className="card-title">Unified Discovery</div>
            <div className="form-row">
              <div><label>Backend URL</label><input required value={backendUrl} onChange={(e) => setBackendUrl(e.target.value)} placeholder="http://localhost:8001" /></div>
              <div><label>SDK Integration Key (optional)</label><input type="password" value={integrationKey} onChange={(e) => setIntegrationKey(e.target.value)} placeholder="Optional X-SuperAdmin-Key" /></div>
            </div>
            <button className="btn btn-primary" type="submit">Discover APIs</button>
          </form>
        )}

        {(tab === "openapi" || tab === "postman") && (
          <form onSubmit={(e) => {
            e.preventDefault();
            try {
              const parsed = JSON.parse(jsonText);
              runAction(() => tab === "openapi"
                ? api.importOpenAPI({ application_id: selectedAppId, specification: parsed })
                : api.importPostman({ application_id: selectedAppId, collection: parsed }));
            } catch {
              onToast("Invalid JSON payload", "error");
            }
          }}>
            <div className="card-title">{tab === "openapi" ? "Import OpenAPI Specification" : "Import Postman Collection"}</div>
            <div className="form-row">
              <div>
                <label>Application</label>
                <select value={selectedAppId || ""} onChange={(e) => onSelectApp(e.target.value)}>
                  {apps.map((a) => <option key={a.id} value={a.id}>{a.name} ({a.base_url})</option>)}
                </select>
              </div>
            </div>
            <div className="form-row">
              <div><label>JSON Payload</label><textarea required value={jsonText} onChange={(e) => setJsonText(e.target.value)} placeholder='{"openapi":"3.0.3","paths":{...}}' /></div>
            </div>
            <button className="btn btn-primary" type="submit">Import</button>
          </form>
        )}

        {tab === "network" && (
          <form onSubmit={(e) => { e.preventDefault(); runAction(() => api.networkDiscover({ application_id: selectedAppId, frontend_url: frontendUrl, duration_seconds: Number(duration) })); }}>
            <div className="card-title">Playwright Network Discovery</div>
            <div className="form-row">
              <div>
                <label>Application</label>
                <select value={selectedAppId || ""} onChange={(e) => onSelectApp(e.target.value)}>
                  {apps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div><label>Local Frontend URL</label><input required value={frontendUrl} onChange={(e) => setFrontendUrl(e.target.value)} /></div>
              <div><label>Duration (sec)</label><input type="number" min={15} max={300} value={duration} onChange={(e) => setDuration(e.target.value)} /></div>
            </div>
            <button className="btn btn-primary" type="submit">Start Observation</button>
          </form>
        )}
      </div>

      <div className="card">
        <div className="card-title">Result</div>
        <pre className="code-box">{output}</pre>
      </div>
    </>
  );
}
