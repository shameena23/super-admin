import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, getConfig, saveConfig, saveCustomerToken } from "../api/client.js";

export default function SignInPage({ onToast }) {
  const navigate = useNavigate();
  const initial = getConfig();
  const [mode, setMode] = useState("customer"); // customer | admin
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [adminKey, setAdminKey] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleCustomerLogin(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.portalLogin({ email, password });
      saveCustomerToken(res.token);
      onToast("Signed in to Customer Portal", "success");
      navigate(`/portal/${res.customer.id}`);
    } catch (err) {
      onToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminLogin(e) {
    e.preventDefault();
    setLoading(true);
    saveConfig(baseUrl, adminKey, baseUrl);
    try {
      await api.listApps();
      onToast("Authenticated as SuperAdmin", "success");
      navigate("/admin");
    } catch (err) {
      saveConfig(baseUrl, "", baseUrl);
      onToast(err.message || "Invalid admin credentials", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="card auth-card">
        <div className="tabs" style={{ marginBottom: 16 }}>
          <button className={`btn btn-sm tab-btn ${mode === "customer" ? "active" : ""}`} onClick={() => setMode("customer")}>
            Customer Sign In
          </button>
          <button className={`btn btn-sm tab-btn ${mode === "admin" ? "active" : ""}`} onClick={() => setMode("admin")}>
            SuperAdmin Sign In
          </button>
        </div>

        {mode === "customer" ? (
          <form onSubmit={handleCustomerLogin}>
            <div className="form-row">
              <div><label>Work Email</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></div>
            </div>
            <div className="form-row">
              <div><label>Password</label><input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" /></div>
            </div>
            <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
              <Link to="/signup" className="btn btn-ghost btn-sm">New? Sign Up</Link>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleAdminLogin}>
            <div className="form-row">
              <div><label>Backend API URL</label><input required value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} /></div>
            </div>
            <div className="form-row">
              <div><label>SuperAdmin Key</label><input required type="password" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} placeholder="SUPERADMIN_ADMIN_KEY" /></div>
            </div>
            <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
              <Link to="/" className="btn btn-ghost btn-sm">&larr; Home</Link>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? "Verifying..." : "Open /admin"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
