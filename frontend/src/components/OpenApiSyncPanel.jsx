import { useState } from "react";

export default function OpenApiSyncPanel({
  app,
  syncing,
  syncError,
  onSyncUrl,
  onImportJson,
  onToast,
}) {
  const [mode, setMode] = useState("url"); // url | upload
  const [isLocked, setIsLocked] = useState(false);
  const [authType, setAuthType] = useState("bearer");
  const [headerName, setHeaderName] = useState("X-API-Key");
  const [username, setUsername] = useState("");
  const [secret, setSecret] = useState("");
  const [specText, setSpecText] = useState("");

  function handleUrlSubmit(e) {
    e.preventDefault();
    const swaggerAuth = isLocked
      ? {
          auth_type: authType,
          header_name: authType === "api_key" ? headerName : "Authorization",
          username: authType === "basic" ? username : null,
          secret,
        }
      : null;
    onSyncUrl(swaggerAuth);
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setSpecText(String(reader.result || ""));
    reader.readAsText(file);
  }

  function handleJsonSubmit(e) {
    e.preventDefault();
    try {
      const parsed = JSON.parse(specText);
      onImportJson(parsed);
    } catch {
      onToast("Invalid JSON in OpenAPI specification", "error");
    }
  }

  return (
    <div style={{ marginTop: 12 }}>
      <div className="tabs" style={{ marginBottom: 12 }}>
        <button type="button" className={`btn btn-sm tab-btn ${mode === "url" ? "active" : ""}`} onClick={() => setMode("url")}>
          Sync from URL
        </button>
        <button type="button" className={`btn btn-sm tab-btn ${mode === "upload" ? "active" : ""}`} onClick={() => setMode("upload")}>
          Upload / Paste openapi.json
        </button>
      </div>

      {mode === "url" ? (
        <form onSubmit={handleUrlSubmit}>
          <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 10 }}>
            Target: <code>{app.openapi_url || app.base_url}</code>
          </p>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, cursor: "pointer" }}>
            <input type="checkbox" style={{ width: "auto" }} checked={isLocked} onChange={(e) => setIsLocked(e.target.checked)} />
            <span>My Swagger URL is password / key protected (used once, not stored)</span>
          </label>

          {isLocked && (
            <div className="form-row">
              <div>
                <label>Swagger Auth Type</label>
                <select value={authType} onChange={(e) => setAuthType(e.target.value)}>
                  <option value="bearer">Bearer Token</option>
                  <option value="basic">Basic Auth (Username + Password)</option>
                  <option value="api_key">API Key Header</option>
                </select>
              </div>
              {authType === "basic" && (
                <div><label>Username</label><input required value={username} onChange={(e) => setUsername(e.target.value)} placeholder="swagger-user" /></div>
              )}
              {authType === "api_key" && (
                <div><label>Header Name</label><input required value={headerName} onChange={(e) => setHeaderName(e.target.value)} placeholder="X-API-Key" /></div>
              )}
              <div>
                <label>{authType === "basic" ? "Password" : "Token / API Key"}</label>
                <input required type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Enter credential" />
              </div>
            </div>
          )}

          <button className="btn btn-primary" type="submit" disabled={syncing}>
            {syncing ? "Syncing..." : "Sync My APIs"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleJsonSubmit}>
          <div className="form-row">
            <div><label>Upload openapi.json file</label><input type="file" accept=".json,application/json" onChange={handleFileChange} /></div>
          </div>
          <div className="form-row">
            <div><label>Or paste OpenAPI JSON</label><textarea required value={specText} onChange={(e) => setSpecText(e.target.value)} placeholder='{"openapi":"3.0.3","paths":{...}}' /></div>
          </div>
          <button className="btn btn-primary" type="submit" disabled={syncing}>
            {syncing ? "Importing..." : "Import OpenAPI JSON"}
          </button>
        </form>
      )}

      {syncError && <div className="toast error" style={{ marginTop: 10 }}>{syncError}</div>}
    </div>
  );
}
