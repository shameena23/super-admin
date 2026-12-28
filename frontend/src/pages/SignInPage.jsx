import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, getConfig, saveConfig, saveCustomerToken } from "../api/client.js";
import { BrandLogo } from "../components/BrandLogo.jsx";

export default function SignInPage({ onToast }) {
  const navigate = useNavigate();
  const initial = getConfig();
  const [mode, setMode] = useState("customer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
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
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <BrandLogo size={30} />
            <strong style={{ fontSize: 18 }}>Super Admin</strong>
          </div>
          <h2 style={{ fontSize: 22 }}>Welcome Back!</h2>
          <p style={{ color: "var(--muted)", fontSize: 13 }}>Sign in to your account to continue.</p>
        </div>

        <div className="tabs" style={{ justifyContent: "center", marginBottom: 16 }}>
          <button className={`btn btn-sm tab-btn ${mode === "customer" ? "active" : ""}`} onClick={() => setMode("customer")}>Customer</button>
          <button className={`btn btn-sm tab-btn ${mode === "admin" ? "active" : ""}`} onClick={() => setMode("admin")}>Super Admin</button>
        </div>

        {mode === "customer" ? (
          <form onSubmit={handleCustomerLogin}>
            <div className="form-row"><div><label>Email address</label><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></div></div>
            <div className="form-row">
              <div>
                <label>Password</label>
                <div className="actions" style={{ flexWrap: "nowrap" }}>
                  <input required type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" />
                  <button type="button" className="btn btn-sm" onClick={() => setShowPw((v) => !v)}>{showPw ? "Hide" : "Show"}</button>
                </div>
              </div>
            </div>
            <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
            <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 13, marginTop: 14 }}>
              Don&apos;t have an account? <Link to="/signup" style={{ color: "var(--cyan)" }}>Register</Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleAdminLogin}>
            <div className="form-row"><div><label>Backend API URL</label><input required value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} /></div></div>
            <div className="form-row"><div><label>SuperAdmin Key</label><input required type="password" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} placeholder="SUPERADMIN_ADMIN_KEY" /></div></div>
            <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Open Super Admin"}
            </button>
            <p style={{ textAlign: "center", marginTop: 14 }}><Link to="/" style={{ color: "var(--muted)", fontSize: 13 }}>&larr; Back to Home</Link></p>
          </form>
        )}
      </div>
    </div>
  );
}
