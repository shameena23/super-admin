import { useState } from "react";
import { Link } from "react-router-dom";
import PublicNav from "../components/PublicNav.jsx";

const FLOW_STEPS = [
  {
    title: "1. Customer Self-Onboarding",
    desc: "Companies register their website URL and integration method in seconds.",
    preview: { event: "POST /api/onboarding/register", name: "Acme Store", base_url: "https://api.acme.com", status: "registered", approved: false },
  },
  {
    title: "2. 24-Hour Review & Approval",
    desc: "Applications wait in review until a SuperAdmin verifies and approves the backend.",
    preview: { portal_state: "waiting_24h", message: "Your website is under review (up to 24h)", approved: false },
  },
  {
    title: "3. SDK & OpenAPI Discovery",
    desc: "Pull sanitized endpoints automatically via Python SDK, OpenAPI, or Postman.",
    preview: { discovery: "sdk", sdk_version: "0.1.0", endpoints_discovered: 14, sanitized: true },
  },
  {
    title: "4. Safe Execution & Audit Logs",
    desc: "Approved endpoints validate schemas, inject env secrets, and log every call.",
    preview: { status: "success", status_code: 200, duration_ms: 18.4, audit_logged: true },
  },
];

const PLANS = [
  { name: "Free Trial", price: "₹0", companies: "1 Company", features: ["Up to 10 endpoints", "Manual & OpenAPI import", "Basic audit logs"] },
  { name: "Pro Plan", price: "₹1,000 / mo", companies: "Up to 3 Companies", featured: true, features: ["Unlimited endpoints", "Python SDK + Postman", "Department Portal access"] },
  { name: "Business", price: "₹2,000 / mo", companies: "Up to 5 Companies", features: ["Everything in Pro", "Playwright network discovery", "Full role & team governance"] },
];

export default function HomePage() {
  const [stepIdx, setStepIdx] = useState(0);
  const current = FLOW_STEPS[stepIdx];

  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main" style={{ maxWidth: 1020 }}>
        <div className="landing-hero" style={{ textAlign: "center", padding: "24px 0" }}>
          <h1>One Control Plane for All Your Customer APIs</h1>
          <p style={{ maxWidth: 660, margin: "12px auto 22px" }}>
            Connect external backends, auto-discover endpoints, enforce default-deny
            approvals, and monitor every API call with full audit logs.
          </p>
          <div className="actions" style={{ justifyContent: "center", gap: 12 }}>
            <Link className="btn btn-primary" to="/signup">Sign Up &amp; Register Website</Link>
            <Link className="btn" to="/signin">Sign In</Link>
            <Link className="btn btn-ghost" to="/how-to-register">How to Register &rarr;</Link>
          </div>
        </div>

        <h2 style={{ fontSize: 18, marginBottom: 8 }}>How SuperAdmin Works</h2>
        <div className="flow-grid">
          <div>
            {FLOW_STEPS.map((s, idx) => (
              <button key={s.title} className={`flow-step ${idx === stepIdx ? "active" : ""}`} onClick={() => setStepIdx(idx)}>
                <strong>{s.title}</strong>
                <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 4 }}>{s.desc}</div>
              </button>
            ))}
          </div>
          <div className="card" style={{ marginBottom: 0 }}>
            <div className="card-title">{current.title} — Live Payload</div>
            <pre className="code-box">{JSON.stringify(current.preview, null, 2)}</pre>
          </div>
        </div>

        <h2 style={{ fontSize: 18, margin: "28px 0 12px" }}>Plans &amp; Company Limits (Roadmap)</h2>
        <div className="stats-row">
          {PLANS.map((p) => (
            <div key={p.name} className={`card plan-card ${p.featured ? "featured" : ""}`}>
              <div className="card-title">{p.name}</div>
              <div className="stat-value" style={{ marginBottom: 4 }}>{p.price}</div>
              <div style={{ color: "#93c5fd", fontSize: 13, marginBottom: 10 }}>{p.companies}</div>
              <ul className="guide-list">
                {p.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
