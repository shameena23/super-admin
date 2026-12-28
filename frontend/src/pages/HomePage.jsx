import { Link } from "react-router-dom";
import PublicNav from "../components/PublicNav.jsx";

function HeroIllustration() {
  return (
    <svg viewBox="0 0 460 320" fill="none" style={{ width: "100%", height: "auto", display: "block" }}>
      <defs>
        <linearGradient id="win-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e293b" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0.95" />
        </linearGradient>
        <linearGradient id="cyan-glow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      <ellipse cx="235" cy="165" rx="195" ry="118" stroke="rgba(56,189,248,0.28)" strokeWidth="1.5" transform="rotate(-12 235 165)" />
      <circle cx="385" cy="68" r="4" fill="#22d3ee" />
      <circle cx="72" cy="242" r="3.5" fill="#60a5fa" />

      {/* Back dashboard window */}
      <rect x="148" y="34" width="265" height="175" rx="14" fill="url(#win-bg)" stroke="rgba(56,189,248,0.38)" strokeWidth="1.5" />
      <circle cx="170" cy="52" r="3.5" fill="#64748b" />
      <circle cx="182" cy="52" r="3.5" fill="#64748b" />
      <circle cx="194" cy="52" r="3.5" fill="#64748b" />
      <rect x="170" y="74" width="100" height="8" rx="4" fill="rgba(148,163,184,0.3)" />
      <rect x="295" y="138" width="18" height="48" rx="4" fill="#0ea5e9" />
      <rect x="321" y="114" width="18" height="72" rx="4" fill="#22d3ee" />
      <rect x="347" y="96" width="18" height="90" rx="4" fill="#3b82f6" />
      <rect x="373" y="78" width="18" height="108" rx="4" fill="url(#cyan-glow)" />

      {/* Front donut window */}
      <rect x="44" y="108" width="235" height="162" rx="14" fill="url(#win-bg)" stroke="rgba(34,211,238,0.5)" strokeWidth="1.6" />
      <circle cx="64" cy="126" r="3" fill="#94a3b8" />
      <circle cx="75" cy="126" r="3" fill="#94a3b8" />
      <circle cx="86" cy="126" r="3" fill="#94a3b8" />
      <circle cx="115" cy="195" r="34" stroke="rgba(59,130,246,0.25)" strokeWidth="12" />
      <circle cx="115" cy="195" r="34" stroke="url(#cyan-glow)" strokeWidth="12" strokeDasharray="150 220" strokeLinecap="round" />
      <rect x="170" y="166" width="82" height="10" rx="5" fill="rgba(148,163,184,0.38)" />
      <rect x="170" y="188" width="64" height="8" rx="4" fill="rgba(56,189,248,0.35)" />
      <rect x="170" y="208" width="74" height="8" rx="4" fill="rgba(148,163,184,0.24)" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main" style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
        <section className="hero-split">
          <div>
            <h1 className="hero-title">
              One Platform to<br />
              Manage All Your<br />
              <span className="gradient-text">Business Dashboards</span>
            </h1>
            <p className="hero-sub">
              Onboard your company, integrate your APIs, manage teams, and monitor
              everything from a single, secure super admin platform.
            </p>
            <div className="actions" style={{ gap: 12 }}>
              <Link className="btn btn-primary" to="/signup">Get Started &rarr;</Link>
              <Link className="btn btn-ghost" to="/how-to-register">&#9654; View Demo</Link>
            </div>
          </div>

          <div style={{ filter: "drop-shadow(0 18px 45px rgba(6, 182, 212, 0.2))" }}>
            <HeroIllustration />
          </div>
        </section>

        <section className="stats-row" style={{ marginTop: 12 }}>
          <div className="card" style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 0 }}>
            <span style={{ fontSize: 22, color: "var(--cyan)" }}>&#127970;</span>
            <div>
              <strong>Multi-Company</strong>
              <div className="stat-label">Manage multiple businesses</div>
            </div>
          </div>
          <div className="card" style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 0 }}>
            <span style={{ fontSize: 22, color: "var(--cyan)", fontFamily: "ui-monospace, monospace" }}>&lt;/&gt;</span>
            <div>
              <strong>API Ready</strong>
              <div className="stat-label">Integrate your existing systems</div>
            </div>
          </div>
          <div className="card" style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 0 }}>
            <span style={{ fontSize: 22, color: "var(--cyan)" }}>&#128737;</span>
            <div>
              <strong>Secure &amp; Private</strong>
              <div className="stat-label">Your data stays with you</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
