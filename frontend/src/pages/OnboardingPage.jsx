import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, saveCustomerToken } from "../api/client.js";
import PublicNav from "../components/PublicNav.jsx";

export default function OnboardingPage({ onToast }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    password: "",
    name: "",
    base_url: "",
    integration_method: "openapi",
    openapi_url: "",
    description: "",
  });
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.onboardRegister({
        ...form,
        openapi_url: form.integration_method === "openapi" ? form.openapi_url || null : null,
      });
      if (res.token) saveCustomerToken(res.token);
      onToast("Website submitted! Redirecting to your portal...", "success");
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
      <main className="landing-main">
        <div className="landing-hero">
          <h1>Connect Your Application to SuperAdmin</h1>
          <p>
            Create your company account and register your backend website to begin
            the 24-hour verification review.
          </p>
        </div>

        <div className="card">
          <div className="card-title">Customer Sign Up &amp; Website Registration</div>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div>
                <label>Your Full Name</label>
                <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="e.g. Shamee" />
              </div>
              <div>
                <label>Work Email</label>
                <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@company.com" />
              </div>
              <div>
                <label>Password (min 6 chars)</label>
                <input required minLength={6} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Create a password" />
              </div>
            </div>

            <div className="form-row">
              <div>
                <label>Company / App Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Acme Store" />
              </div>
              <div>
                <label>Backend Base URL</label>
                <input required value={form.base_url} onChange={(e) => setForm({ ...form, base_url: e.target.value })} placeholder="http://localhost:8001" />
              </div>
            </div>

            <div className="form-row">
              <div>
                <label>Integration Method</label>
                <select value={form.integration_method} onChange={(e) => setForm({ ...form, integration_method: e.target.value })}>
                  <option value="openapi">OpenAPI / Swagger</option>
                  <option value="manual">Manual / Python SDK</option>
                </select>
              </div>
              {form.integration_method === "openapi" && (
                <div>
                  <label>OpenAPI Spec URL</label>
                  <input required value={form.openapi_url} onChange={(e) => setForm({ ...form, openapi_url: e.target.value })} placeholder="http://localhost:8001/openapi.json" />
                </div>
              )}
            </div>

            <div className="form-row">
              <div>
                <label>Description</label>
                <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What does your application do?" />
              </div>
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Submitting..." : "Create Account & Submit"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
