import { useState } from "react";
import { CopyButton } from "./UiHelpers.jsx";

const STACKS = {
  python: {
    label: "Python (FastAPI)",
    installFile: "Terminal (inside your backend virtual environment)",
    install: "pip install superadmin-sdk",
    connectFile: "main.py (where `app = FastAPI()` is defined)",
    connect: `from superadmin_sdk import SuperAdmin\n\nSuperAdmin.connect(app, integration_key="your-secret-key")`,
  },
  node: {
    label: "Node.js (Express)",
    installFile: "Terminal (inside your Express project root)",
    install: "npm install swagger-jsdoc",
    connectFile: "app.js or server.js (where `const app = express()` is defined)",
    connect: `const swaggerJsdoc = require("swagger-jsdoc");\nconst spec = swaggerJsdoc({ definition: { openapi: "3.0.0", info: { title: "My API", version: "1.0.0" } }, apis: ["./routes/*.js"] });\n\napp.get("/superadmin/catalogue", (req, res) => {\n  if (req.headers["x-superadmin-key"] !== "your-secret-key") return res.status(401).json({ detail: "Unauthorized" });\n  res.json({ framework: "express", sdk_version: "0.1.0", specification: spec });\n});`,
  },
  java: {
    label: "Java (Spring Boot)",
    installFile: "pom.xml (inside <dependencies>...</dependencies>)",
    install: `<!-- Auto-generates /v3/api-docs -->\n<dependency>\n  <groupId>org.springdoc</groupId>\n  <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>\n  <version>2.6.0</version>\n</dependency>`,
    connectFile: "src/main/java/<your-package>/controller/SuperAdminController.java",
    connect: `package com.example.myapp.controller; // match your package\n\nimport jakarta.servlet.http.HttpServletRequest;\nimport java.util.Map;\nimport org.springframework.http.ResponseEntity;\nimport org.springframework.web.bind.annotation.GetMapping;\nimport org.springframework.web.bind.annotation.RequestHeader;\nimport org.springframework.web.bind.annotation.RestController;\nimport org.springframework.web.client.RestTemplate;\n\n@RestController\npublic class SuperAdminController {\n  @GetMapping("/superadmin/catalogue")\n  public ResponseEntity<?> catalogue(\n      @RequestHeader(value = "X-SuperAdmin-Key", defaultValue = "") String key,\n      HttpServletRequest req) {\n    if (!"your-secret-key".equals(key)) return ResponseEntity.status(401).build();\n    Map<?, ?> spec = new RestTemplate().getForObject("http://localhost:" + req.getLocalPort() + "/v3/api-docs", Map.class);\n    return ResponseEntity.ok(Map.of("framework", "spring", "sdk_version", "0.1.0", "specification", spec));\n  }\n}`,
  },
};

export default function SdkSetupChecklist({
  app,
  sdkKey,
  onSdkKeyChange,
  onDiscover,
  syncing,
  syncError,
  hasEndpoints,
  onToast,
}) {
  const [stack, setStack] = useState("python");
  const [showGuide, setShowGuide] = useState(!hasEndpoints);
  const [done, setDone] = useState({ s1: false, s2: false, s3: false });
  const toggle = (k) => setDone((prev) => ({ ...prev, [k]: !prev[k] }));
  const current = STACKS[stack];
  const baseUrl = (app.base_url || "").replace(/\/+$/, "");
  const testCmd = `curl -H "X-SuperAdmin-Key: your-secret-key" ${baseUrl}/superadmin/catalogue`;

  const stepStyle = (ok) => ({
    background: "var(--surface-2)",
    borderColor: ok ? "var(--success)" : "var(--border)",
    marginBottom: 10,
    padding: 14,
  });

  return (
    <div style={{ marginTop: 12 }}>
      {hasEndpoints && (
        <div style={{ marginBottom: 10 }}>
          <button type="button" className="btn btn-sm" onClick={() => setShowGuide((v) => !v)}>
            {showGuide ? "Hide Setup Guide" : "Show SDK Setup Guide"}
          </button>
        </div>
      )}

      {showGuide && (
        <>
          <div className="tabs" style={{ marginBottom: 10 }}>
            {Object.entries(STACKS).map(([id, s]) => (
              <button key={id} type="button" className={`btn btn-sm tab-btn ${stack === id ? "active" : ""}`} onClick={() => setStack(id)}>
                {s.label}
              </button>
            ))}
          </div>

      <div className="card" style={stepStyle(done.s1)}>
        <div className="actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <strong>{done.s1 ? "✓ " : "1. "}Install / Add Dependency ({current.label})</strong>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>Where: <code>{current.installFile}</code></div>
          </div>
          <div className="actions">
            <CopyButton text={current.install} label="Copy" onToast={onToast} />
            <button type="button" className={`btn btn-sm ${done.s1 ? "btn-success" : ""}`} onClick={() => toggle("s1")}>
              {done.s1 ? "Done ✓" : "Mark Done"}
            </button>
          </div>
        </div>
        <pre className="code-box" style={{ marginTop: 8 }}>{current.install}</pre>
      </div>

      <div className="card" style={stepStyle(done.s2)}>
        <div className="actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <strong>{done.s2 ? "✓ " : "2. "}Expose Catalogue Endpoint</strong>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>File: <code>{current.connectFile}</code></div>
          </div>
          <div className="actions">
            <CopyButton text={current.connect} label="Copy" onToast={onToast} />
            <button type="button" className={`btn btn-sm ${done.s2 ? "btn-success" : ""}`} onClick={() => toggle("s2")}>
              {done.s2 ? "Done ✓" : "Mark Done"}
            </button>
          </div>
        </div>
        <pre className="code-box" style={{ marginTop: 8 }}>{current.connect}</pre>
      </div>

      <div className="card" style={stepStyle(done.s3)}>
        <div className="actions" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <strong>{done.s3 ? "✓ " : "3. "}Verify Catalogue Endpoint</strong>
          <div className="actions">
            <CopyButton text={testCmd} label="Copy" onToast={onToast} />
            <button type="button" className={`btn btn-sm ${done.s3 ? "btn-success" : ""}`} onClick={() => toggle("s3")}>
              {done.s3 ? "Done ✓" : "Mark Done"}
            </button>
          </div>
        </div>
        <pre className="code-box" style={{ marginTop: 8 }}>{testCmd}</pre>
      </div>
        </>
      )}

      <div className="card" style={stepStyle(hasEndpoints)}>
        <div style={{ marginBottom: 8 }}>
          <strong>{hasEndpoints ? "✓ " : "4. "}Sync &amp; Select Your APIs</strong>
        </div>
        <form onSubmit={onDiscover} className="form-row" style={{ alignItems: "end", marginBottom: 0 }}>
          <div>
            <label>Enter Your Integration Key</label>
            <input required type="password" value={sdkKey} onChange={(e) => onSdkKeyChange(e.target.value)} placeholder="Same key used in Step 2" />
          </div>
          <div>
            <button className="btn btn-primary" type="submit" disabled={syncing}>
              {syncing ? "Syncing..." : "Sync My APIs"}
            </button>
          </div>
        </form>
        {syncError && (
          <div className="toast error" style={{ marginTop: 10 }}>
            {syncError}
          </div>
        )}
      </div>
    </div>
  );
}
