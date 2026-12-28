import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, saveCustomerToken } from "../api/client.js";
import { BrandLogo } from "../components/BrandLogo.jsx";
import PublicNav from "../components/PublicNav.jsx";

export default function OnboardingPage({ onToast }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      return onToast("Passwords do not match", "error");
    }
    setLoading(true);
    try {
      const res = await api.onboardRegister({
        full_name: form.full_name,
        email: form.email,
        password: form.password,
      });
      if (res.token) saveCustomerToken(res.token);
      onToast("Account created! Welcome to your Account Hub.", "success");
      navigate(`/portal/${res.customer.id}`);
    } catch (err) {
      onToast(err.message, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main" style={{ maxWidth: 460 }}>
        <div className="card auth-card" style={{ maxWidth: "100%" }}>
          <div style={{ textAlign: "center", marginBottom: 18 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <BrandLogo size={28} />
              <strong style={{ fontSize: 17 }}>Super Admin</strong>
            </div>
            <h1 style={{ fontSize: 22 }}>Create Your Account</h1>
            <p style={{ color: "var(--muted)", fontSize: 13 }}>
              Start with Free Trial (1 company included). Upgrade anytime inside your hub.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div><label>Full Name</label><input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="e.g. Shamee" /></div>
            </div>
            <div className="form-row">
              <div><label>Business Email</label><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@company.com" /></div>
            </div>
            <div className="form-row">
              <div><label>Password (min 6 chars)</label><input required minLength={6} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Create password" /></div>
            </div>
            <div className="form-row">
              <div><label>Confirm Password</label><input required minLength={6} type="password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} placeholder="Re-enter password" /></div>
            </div>
            <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} type="submit" disabled={loading}>
              {loading ? "Creating Account..." : "Create Account"}
            </button>
            <p style={{ textAlign: "center", color: "var(--muted)", fontSize: 13, marginTop: 14 }}>
              Already have an account? <Link to="/signin" style={{ color: "var(--cyan)" }}>Sign In</Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
