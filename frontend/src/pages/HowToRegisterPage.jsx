import { useState } from "react";
import { Link } from "react-router-dom";
import PublicNav from "../components/PublicNav.jsx";
import { CopyButton, MethodBadge } from "../components/UiHelpers.jsx";

const STEPS = [
  {
    id: 1,
    title: "1. Sign Up & Register Your Website",
    summary: "Create your company account and submit your backend Base URL + integration method.",
    tip: "Choose OpenAPI/Swagger if you have /openapi.json or /v3/api-docs, or Manual/SDK for custom auth.",
  },
  {
    id: 2,
    title: "2. 24-Hour Verification Review",
    summary: "Your portal opens in a 24-hour waiting screen while a SuperAdmin verifies your domain.",
    tip: "Once approved in /admin, your portal automatically unlocks Stage 2 setup.",
  },
  {
    id: 3,
    title: "3. Connect SDK or Locked Swagger",
    summary: "Sync your endpoints via Python SDK, Spring Boot controller, OpenAPI URL, or JSON upload.",
    tip: "Locked Swagger URLs use Basic, Bearer, or API Key auth in memory without saving your password.",
  },
  {
    id: 4,
    title: "4. Approve APIs & Save Encrypted Keys",
    summary: "Bulk-approve GET APIs in 1 click, toggle write permissions, and encrypt your API secret.",
    tip: "Your Company & Department workspaces can now execute approved endpoints with full audit logs.",
  },
];

const SNIPPETS = {
  python: `pip install superadmin-sdk\n\nfrom superadmin_sdk import SuperAdmin\nSuperAdmin.connect(app, integration_key="my-key")`,
  java: `@GetMapping("/superadmin/catalogue")\npublic ResponseEntity<?> catalogue(@RequestHeader("X-SuperAdmin-Key") String k) {\n  if (!"my-key".equals(k)) return ResponseEntity.status(401).build();\n  return ResponseEntity.ok(Map.of("framework", "spring", "specification", spec));\n}`,
  node: `app.get("/superadmin/catalogue", (req, res) => {\n  if (req.headers["x-superadmin-key"] !== "my-key") return res.status(401).end();\n  res.json({ framework: "express", specification: spec });\n});`,
};

export default function HowToRegisterPage({ onToast }) {
  const [step, setStep] = useState(1);
  const [stack, setStack] = useState("python");
  const [demoApp, setDemoApp] = useState("Acme Store");
  const [demoSynced, setDemoSynced] = useState(false);
  const [demoApproved, setDemoApproved] = useState(false);

  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main" style={{ maxWidth: 1100 }}>
        <div className="landing-hero">
          <h1>How to Register &amp; Connect Your Backend</h1>
          <p>Click any step on the left to try the interactive demo on the right.</p>
        </div>

        <div className="guide-split">
          <div>
            {STEPS.map((s) => (
              <button key={s.id} className={`guide-step-btn ${step === s.id ? "active" : ""}`} onClick={() => setStep(s.id)}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{s.title}</div>
                <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 6 }}>{s.summary}</div>
                <small style={{ color: "#93c5fd" }}>{s.tip}</small>
              </button>
            ))}
            <div className="actions" style={{ marginTop: 14 }}>
              <Link className="btn btn-primary" to="/signup">Start Registration Now</Link>
              <Link className="btn" to="/signin">Already Registered? Sign In</Link>
            </div>
          </div>

          <div className="card demo-pane">
            <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div className="card-title" style={{ marginBottom: 0 }}>Live Interactive Demo — Step {step}</div>
              <span className="status-pill approved">Preview</span>
            </div>

            {step === 1 && (
              <>
                <div className="form-row">
                  <div><label>Try typing your App Name</label><input value={demoApp} onChange={(e) => setDemoApp(e.target.value)} /></div>
                </div>
                <pre className="code-box">{JSON.stringify({ name: demoApp || "Acme Store", base_url: "http://localhost:8080", integration_method: "openapi", status: "registered", approved: false }, null, 2)}</pre>
              </>
            )}

            {step === 2 && (
              <div className="card" style={{ background: "var(--surface-2)", marginBottom: 0 }}>
                <span className="status-pill pending" style={{ marginBottom: 8 }}>Under Review — 24h Window</span>
                <div className="card-title">{demoApp || "Acme Store"} is waiting for approval</div>
                <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 10 }}>
                  Verification typically completes within 24 hours. Once approved, refresh your portal to unlock Step 3.
                </p>
                <div className="stat-card"><div className="stat-label">Estimated Wait</div><div className="stat-value">Up to 24h</div></div>
              </div>
            )}

            {step === 3 && (
              <>
                <div className="tabs">
                  {[["python", "Python"], ["java", "Spring Boot"], ["node", "Node.js"]].map(([id, label]) => (
                    <button key={id} className={`btn btn-sm tab-btn ${stack === id ? "active" : ""}`} onClick={() => setStack(id)}>{label}</button>
                  ))}
                  <CopyButton text={SNIPPETS[stack]} label="Copy Code" onToast={onToast} />
                </div>
                <pre className="code-box" style={{ marginBottom: 12 }}>{SNIPPETS[stack]}</pre>
                <button className="btn btn-primary btn-sm" onClick={() => setDemoSynced(true)}>
                  {demoSynced ? "Synced 3 Endpoints ✓" : "Simulate Sync My APIs"}
                </button>
              </>
            )}

            {step === 4 && (
              <div>
                <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div><MethodBadge method="GET" /><strong>/api/orders</strong></div>
                  <button className={`btn btn-sm ${demoApproved ? "btn-success" : "btn-primary"}`} onClick={() => setDemoApproved((v) => !v)}>
                    {demoApproved ? "Approved ✓" : "Click to Approve"}
                  </button>
                </div>
                <pre className="code-box">{JSON.stringify(demoApproved ? { status: "success", status_code: 200, data: [{ id: 101, total: 49.5 }] } : { error_code: "ENDPOINT_NOT_APPROVED", message: "Approve the endpoint above to execute" }, null, 2)}</pre>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
