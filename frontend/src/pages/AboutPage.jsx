import { Link } from "react-router-dom";
import PublicNav from "../components/PublicNav.jsx";

export default function AboutPage() {
  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main">
        <div className="landing-hero">
          <h1>About SuperAdmin</h1>
          <p>
            SuperAdmin is a multi-tenant API integration and governance platform built
            to bridge companies, departments, and external customer backends safely.
          </p>
        </div>

        <div className="card">
          <div className="card-title">Why We Built It</div>
          <p style={{ color: "var(--muted)", fontSize: 14 }}>
            Integrating with multiple customer APIs usually means hardcoding endpoints,
            exposing credentials, and losing visibility into who called what. SuperAdmin
            centralizes discovery, approval, credential indirection, and execution logging
            into one controlled gateway.
          </p>
        </div>

        <div className="card">
          <div className="card-title">Core Architecture Principles</div>
          <ul className="guide-list">
            <li><strong>Zero-Secret Database:</strong> Only environment variable references are stored in SQL, never raw API keys.</li>
            <li><strong>Privacy-First SDK:</strong> Sensitive OpenAPI examples, descriptions, and defaults are stripped before leaving customer servers.</li>
            <li><strong>Role-Based Portals:</strong> Separate workflows for Platform SuperAdmins, Company Admins, and Departments.</li>
          </ul>
        </div>

        <div className="actions">
          <Link className="btn btn-primary" to="/signup">Register Your Website</Link>
          <Link className="btn" to="/how-to-register">View Registration Guide</Link>
        </div>
      </main>
    </div>
  );
}
