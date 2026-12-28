import { useState } from "react";
import { Link } from "react-router-dom";
import { api, getConfig, saveConfig } from "../api/client.js";

export default function AdminLogin({ onSuccess, onToast }) {
  const initial = getConfig();
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [adminKey, setAdminKey] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e) {
    e.preventDefault();
    setLoading(true);
    saveConfig(baseUrl, adminKey);
    try {
      await api.listApps();
      onToast("Authenticated as SuperAdmin", "success");
      onSuccess();
    } catch (err) {
      saveConfig(baseUrl, "");
      onToast(err.message || "Invalid admin credentials", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="brand" style={{ marginBottom: 16 }}>
          <span className="brand-dot" />
          <div>
            <div className="brand-title">SuperAdmin Portal</div>
            <div className="brand-sub">Authentication Required</div>
          </div>
        </div>
        <form onSubmit={handleLogin}>
          <div className="form-row">
            <div>
              <label>Backend API URL</label>
              <input required value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="http://localhost:8000" />
            </div>
          </div>
          <div className="form-row">
            <div>
              <label>SuperAdmin Key / Password</label>
              <input required type="password" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} placeholder="Enter SUPERADMIN_ADMIN_KEY" />
            </div>
          </div>
          <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
            <Link to="/" className="btn btn-ghost btn-sm">&larr; Back to Onboarding</Link>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Sign In"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
