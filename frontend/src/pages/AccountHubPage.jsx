import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, clearCustomerToken, getConfig } from "../api/client.js";
import { BrandLogo } from "../components/BrandLogo.jsx";

const PLANS = [
  { tier: "free", name: "Free Trial", price: "₹0", max: 1, desc: "1 Company · Up to 10 endpoints" },
  { tier: "pro", name: "Pro Plan", price: "₹1,000 / mo", max: 3, desc: "Up to 3 Companies · Unlimited endpoints" },
  { tier: "business", name: "Business", price: "₹2,000 / mo", max: 5, desc: "Up to 5 Companies · Full governance" },
];

export default function AccountHubPage({ onToast }) {
  const { userId } = useParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState("businesses"); // businesses | plans | profile
  const [data, setData] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [compForm, setCompForm] = useState({ name: "", base_url: "", integration_method: "openapi", openapi_url: "", description: "" });
  const [profile, setProfile] = useState({ full_name: "", company_name: "", job_title: "", phone: "" });
  const [downgradeTarget, setDowngradeTarget] = useState(null);
  const [keepIds, setKeepIds] = useState([]);

  const loadHub = useCallback(async () => {
    if (!getConfig().customerToken) return navigate("/signin", { replace: true });
    try {
      const me = await api.portalMe();
      if (userId && me.customer.id !== userId) {
        return navigate(`/portal/${me.customer.id}`, { replace: true });
      }
      setData(me);
      setProfile({
        full_name: me.customer.full_name || "",
        company_name: me.customer.company_name || "",
        job_title: me.customer.job_title || "",
        phone: me.customer.phone || "",
      });
    } catch {
      clearCustomerToken();
      navigate("/signin", { replace: true });
    }
  }, [navigate, userId]);

  useEffect(() => {
    loadHub();
  }, [loadHub]);

  if (!data) return <div className="auth-shell"><div className="card">Loading Account Hub...</div></div>;

  const { customer, plan, companies } = data;
  const approvedCount = companies.filter((c) => c.portal_state === "approved").length;
  const pendingCount = companies.filter((c) => c.portal_state === "pending").length;
  const activeCount = plan.used_companies;
  const atLimit = activeCount >= plan.max_companies;

  async function handleAddCompany(e) {
    e.preventDefault();
    try {
      await api.portalCreateCompany({ ...compForm, openapi_url: compForm.integration_method === "openapi" ? compForm.openapi_url || null : null });
      setCompForm({ name: "", base_url: "", integration_method: "openapi", openapi_url: "", description: "" });
      setShowAdd(false);
      onToast("Business submitted for 24h approval!", "success");
      loadHub();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    try {
      await api.portalUpdateProfile(profile);
      onToast("Profile settings updated", "success");
      loadHub();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function handlePlanChange(planObj) {
    if (companies.length > planObj.max) {
      setKeepIds(companies.slice(0, planObj.max).map((c) => c.id));
      setDowngradeTarget(planObj);
      return;
    }
    try {
      await api.portalChangePlan(planObj.tier);
      onToast("Subscription plan updated!", "success");
      loadHub();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  async function confirmDowngrade(e) {
    e.preventDefault();
    try {
      await api.portalChangePlan(downgradeTarget.tier, keepIds);
      onToast(`Switched to ${downgradeTarget.name}`, "success");
      setDowngradeTarget(null);
      loadHub();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  function toggleKeepId(id) {
    setKeepIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < downgradeTarget.max
          ? [...prev, id]
          : prev
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <BrandLogo size={28} />
          <div>
            <div className="brand-title">Super Admin</div>
            <div className="brand-sub">Account Hub</div>
          </div>
        </div>
        <nav className="nav-list">
          <button className={`nav-item ${tab === "businesses" ? "active" : ""}`} onClick={() => setTab("businesses")}>My Businesses</button>
          <button className={`nav-item ${tab === "plans" ? "active" : ""}`} onClick={() => setTab("plans")}>Subscription &amp; Plans</button>
          <button className={`nav-item ${tab === "profile" ? "active" : ""}`} onClick={() => setTab("profile")}>Profile Settings</button>
        </nav>
        <div className="sidebar-footer">
          <div className="card" style={{ padding: 12, marginBottom: 10 }}>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>{plan.name}</div>
            <strong style={{ fontSize: 14, color: "var(--cyan)" }}>{activeCount} / {plan.max_companies} Active</strong>
          </div>
          <button className="btn btn-danger btn-sm" style={{ width: "100%" }} onClick={() => { clearCustomerToken(); navigate("/signin"); }}>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <div>
            <h1>{tab === "businesses" ? "My Businesses" : tab === "plans" ? "Subscription & Plans" : "Profile Settings"}</h1>
            <small style={{ color: "var(--muted)" }}>Signed in as {customer.full_name} ({customer.email})</small>
          </div>
          <div className="actions">
            <button className="btn btn-sm" onClick={loadHub}>Refresh</button>
            <button className="btn btn-primary btn-sm" onClick={() => { setTab("businesses"); atLimit ? setTab("plans") : setShowAdd((v) => !v); }}>
              {atLimit ? "Upgrade to Add More" : showAdd ? "Close Form" : "+ Add New Business"}
            </button>
          </div>
        </header>

        <main className="content">
          {tab === "businesses" && (
            <>
              <div className="stats-row">
                <div className="stat-card blue"><div className="stat-label">Total Businesses</div><div className="stat-value">{companies.length}</div></div>
                <div className="stat-card green"><div className="stat-label">Approved</div><div className="stat-value">{approvedCount}</div></div>
                <div className="stat-card amber"><div className="stat-label">24h Review</div><div className="stat-value">{pendingCount}</div></div>
                <div className="stat-card purple"><div className="stat-label">Active / Limit</div><div className="stat-value">{activeCount} / {plan.max_companies}</div></div>
              </div>

              {showAdd && (
                <div className="card">
                  <div className="card-title">Register a New Business</div>
                  <form onSubmit={handleAddCompany}>
                    <div className="form-row">
                      <div><label>Company / App Name</label><input required value={compForm.name} onChange={(e) => setCompForm({ ...compForm, name: e.target.value })} placeholder="e.g. Acme Foods" /></div>
                      <div><label>Backend Base URL</label><input required value={compForm.base_url} onChange={(e) => setCompForm({ ...compForm, base_url: e.target.value })} placeholder="http://localhost:8080" /></div>
                    </div>
                    <div className="form-row">
                      <div><label>Integration Method</label><select value={compForm.integration_method} onChange={(e) => setCompForm({ ...compForm, integration_method: e.target.value })}><option value="openapi">OpenAPI / Swagger</option><option value="manual">SDK Integration</option></select></div>
                      {compForm.integration_method === "openapi" && <div><label>OpenAPI Spec URL</label><input required value={compForm.openapi_url} onChange={(e) => setCompForm({ ...compForm, openapi_url: e.target.value })} placeholder="http://localhost:8080/v3/api-docs" /></div>}
                    </div>
                    <button className="btn btn-primary" type="submit">Submit for Approval</button>
                  </form>
                </div>
              )}

              <div className="grid-2" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 16 }}>
                {companies.map((c) => (
                  <div key={c.id} className="card" style={{ marginBottom: 0 }}>
                    <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                      <strong>{c.name}</strong>
                      <span className={`status-pill ${c.portal_state}`}>{c.portal_state === "pending" ? "24h Review" : c.portal_state}</span>
                    </div>
                    <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 10 }}>{c.base_url}</div>
                    {c.portal_state === "pending" && <p style={{ fontSize: 12, color: "var(--muted)" }}>Under verification (up to 24 hours).</p>}
                    {c.portal_state === "rejected" && <div className="toast error" style={{ fontSize: 12 }}>Reason: {c.status_reason || "Not approved"}</div>}
                    {c.portal_state === "paused" && (
                      <div>
                        <p style={{ fontSize: 12, color: "var(--warning)", marginBottom: 8 }}>Paused due to {plan.name} limit. Endpoints &amp; keys are safely preserved.</p>
                        <button className="btn btn-sm" onClick={() => setTab("plans")}>Upgrade Plan to Unlock</button>
                      </div>
                    )}
                    {c.portal_state === "approved" && (
                      <button className="btn btn-primary btn-sm" onClick={() => navigate(`/portal/${customer.id}/company/${c.id}`)}>
                        Manage APIs &amp; Keys &rarr;
                      </button>
                    )}
                  </div>
                ))}
                {!companies.length && (
                  <div className="card">
                    <div className="card-title">No businesses registered yet</div>
                    <p style={{ color: "var(--muted)", fontSize: 13 }}>Click &quot;+ Add New Business&quot; in the top right to connect your first website.</p>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "plans" && (
            <div className="stats-row" style={{ gap: 18 }}>
              {PLANS.map((p) => {
                const active = plan.tier === p.tier;
                return (
                  <div key={p.tier} className={`card plan-card ${active ? "featured" : ""}`}>
                    <div className="actions" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                      <div className="card-title" style={{ marginBottom: 0 }}>{p.name}</div>
                      {active && <span className="status-pill approved">Current</span>}
                    </div>
                    <div className="stat-value" style={{ marginBottom: 6 }}>{p.price}</div>
                    <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 14 }}>{p.desc}</p>
                    <button className={`btn ${active ? "" : "btn-primary"} btn-sm`} disabled={active} onClick={() => handlePlanChange(p)}>
                      {active ? "Active Plan" : `Switch to ${p.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === "profile" && (
            <div className="card" style={{ maxWidth: 560 }}>
              <div className="card-title">Account &amp; Profile Settings</div>
              <form onSubmit={handleSaveProfile}>
                <div className="form-row">
                  <div><label>Full Name</label><input required value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} /></div>
                  <div><label>Organization Name</label><input value={profile.company_name} onChange={(e) => setProfile({ ...profile, company_name: e.target.value })} placeholder="e.g. Acme Corp" /></div>
                </div>
                <div className="form-row">
                  <div><label>Job Title / Role</label><input value={profile.job_title} onChange={(e) => setProfile({ ...profile, job_title: e.target.value })} placeholder="e.g. CTO / Admin" /></div>
                  <div><label>Contact Phone</label><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="+91 ..." /></div>
                </div>
                <div className="form-row">
                  <div><label>Registered Email (read-only)</label><input disabled value={customer.email} /></div>
                  <div><label>Account ID</label><input disabled value={customer.id} /></div>
                </div>
                <button className="btn btn-primary" type="submit">Save Profile Settings</button>
              </form>
            </div>
          )}
        </main>
      </div>

      {downgradeTarget && (
        <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && setDowngradeTarget(null)}>
          <div className="modal-card">
            <div className="modal-header">
              <h3>Choose {downgradeTarget.max} Active Company</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setDowngradeTarget(null)}>&times;</button>
            </div>
            <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 12 }}>
              {downgradeTarget.name} allows {downgradeTarget.max} active company (and up to 10 active endpoints on Free). Extra companies will be paused until you upgrade again.
            </p>
            <form onSubmit={confirmDowngrade}>
              {companies.map((c) => (
                <label key={c.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", cursor: "pointer", color: "var(--text)" }}>
                  <input type="checkbox" style={{ width: "auto" }} checked={keepIds.includes(c.id)} onChange={() => toggleKeepId(c.id)} />
                  <span><strong>{c.name}</strong> ({c.base_url})</span>
                </label>
              ))}
              <div className="actions" style={{ marginTop: 14, justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-sm" onClick={() => setDowngradeTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={keepIds.length !== downgradeTarget.max}>
                  Confirm Switch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
