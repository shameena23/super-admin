import { Link } from "react-router-dom";
import PublicNav from "../components/PublicNav.jsx";

const PLANS = [
  {
    name: "Free Trial",
    price: "₹0",
    period: "Forever",
    companies: "1 Company per email",
    badge: "Starter",
    features: [
      "Register 1 company website",
      "Up to 10 API endpoints",
      "OpenAPI & SDK discovery",
      "Basic API execution logs",
      "24-hour verification review",
    ],
    cta: "Start Free Trial",
  },
  {
    name: "Pro Plan",
    price: "₹1,000",
    period: "/ month",
    companies: "Up to 3 Companies per email",
    badge: "Most Popular",
    featured: true,
    features: [
      "Manage up to 3 companies under 1 email",
      "Unlimited API endpoints",
      "Locked Swagger & JSON upload",
      "Multiple named encrypted API keys",
      "Department & Employee Portal access",
    ],
    cta: "Choose Pro Plan",
  },
  {
    name: "Business",
    price: "₹2,000",
    period: "/ month",
    companies: "Up to 5 Companies per email",
    badge: "Scale",
    features: [
      "Manage up to 5 companies under 1 email",
      "Everything in Pro Plan",
      "Playwright network discovery",
      "Full team & role governance",
      "Priority approval & audit retention",
    ],
    cta: "Choose Business",
  },
];

export default function PricingPage() {
  return (
    <div className="landing-shell">
      <PublicNav />
      <main className="landing-main">
        <div className="landing-hero" style={{ textAlign: "center", marginBottom: 32 }}>
          <h1 className="hero-title" style={{ fontSize: 34 }}>
            Simple, Transparent <span className="gradient-text">Pricing</span>
          </h1>
          <p className="hero-sub" style={{ margin: "0 auto" }}>
            Start free with one company. Upgrade anytime to manage multiple
            companies and unlock advanced discovery &amp; department controls.
          </p>
        </div>

        <div className="stats-row" style={{ gap: 20 }}>
          {PLANS.map((plan) => (
            <div key={plan.name} className={`card plan-card ${plan.featured ? "featured" : ""}`} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
              <div>
                <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div className="card-title" style={{ marginBottom: 0 }}>{plan.name}</div>
                  <span className={`status-pill ${plan.featured ? "approved" : "pending"}`}>{plan.badge}</span>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 6 }}>
                  <span className="stat-value" style={{ fontSize: 32 }}>{plan.price}</span>
                  <span style={{ color: "var(--muted)", fontSize: 13 }}>{plan.period}</span>
                </div>
                <div style={{ color: "var(--cyan)", fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
                  {plan.companies}
                </div>
                <ul className="guide-list" style={{ marginBottom: 20 }}>
                  {plan.features.map((f) => <li key={f}>{f}</li>)}
                </ul>
              </div>
              <Link className={`btn ${plan.featured ? "btn-primary" : ""}`} style={{ textAlign: "center" }} to="/signup">
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
