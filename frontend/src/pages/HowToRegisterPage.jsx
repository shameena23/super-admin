import { useState } from "react";
import { Link } from "react-router-dom";
import PublicNav from "../components/PublicNav.jsx";
import { CopyButton } from "../components/UiHelpers.jsx";

const STEPS = [
  ["Step 1: Sign Up & Submit Your Website", "Go to Sign Up and submit your company/app name, backend Base URL, and integration method (OpenAPI or Manual/SDK)."],
  ["Step 2: 24-Hour SuperAdmin Review", "Your website starts as registered (unapproved). A SuperAdmin reviews and approves it in /admin within 24 hours."],
  ["Step 3: Connect SDK or OpenAPI", "Once approved, attach the SuperAdmin Python SDK to your FastAPI backend or sync your OpenAPI / Postman collection."],
  ["Step 4: Approve Endpoints & Execute", "Approve discovered endpoints, map API keys to server environment variables, and run requests safely with audit logs."],
];

export default function HowToRegisterPage({ onToast }) {
  const [appTitle, setAppTitle] = useState("MyFastAPIApp");
  const [sdkKey, setSdkKey] = useState("my-secret-integration-key");

  const snippet = `pip install superadmin-sdk

from fastapi import FastAPI
from superadmin_sdk import SuperAdmin

app = FastAPI(title="${appTitle}")
SuperAdmin.connect(app, integration_key="${sdkKey}")`;

  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main">
        <div className="landing-hero">
          <h1>How to Register Your Website</h1>
          <p>Follow these four steps to onboard your backend onto SuperAdmin.</p>
        </div>

        {STEPS.map(([title, desc]) => (
          <div className="card" key={title}>
            <div className="card-title">{title}</div>
            <p style={{ color: "var(--muted)", fontSize: 14 }}>{desc}</p>
          </div>
        ))}

        <div className="card">
          <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div className="card-title" style={{ marginBottom: 0 }}>Interactive Python SDK Snippet Generator</div>
            <CopyButton text={snippet} label="Copy Snippet" onToast={onToast} />
          </div>
          <div className="form-row">
            <div><label>App Title</label><input value={appTitle} onChange={(e) => setAppTitle(e.target.value)} /></div>
            <div><label>Integration Key</label><input value={sdkKey} onChange={(e) => setSdkKey(e.target.value)} /></div>
          </div>
          <pre className="code-box">{snippet}</pre>
        </div>

        <div className="actions">
          <Link className="btn btn-primary" to="/signup">Start Registration Now</Link>
          <Link className="btn" to="/signin">Already Registered? Sign In</Link>
        </div>
      </main>
    </div>
  );
}
