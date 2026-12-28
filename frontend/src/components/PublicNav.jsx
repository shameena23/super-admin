import { Link, useLocation } from "react-router-dom";
import { BrandLogo } from "./BrandLogo.jsx";

export default function PublicNav() {
  const { pathname } = useLocation();
  const active = (path) => (pathname === path ? "active-link" : "");

  return (
    <header className="landing-nav">
      <Link to="/" className="brand" style={{ textDecoration: "none", color: "inherit" }}>
        <BrandLogo size={30} />
        <div>
          <div className="brand-title">Super Admin</div>
          <div className="brand-sub">Multi-Company Platform</div>
        </div>
      </Link>

      <nav className="pub-links">
        <Link className={`pub-link ${active("/")}`} to="/">Features</Link>
        <Link className={`pub-link ${active("/how-to-register")}`} to="/how-to-register">How to Register</Link>
        <Link className={`pub-link ${active("/pricing")}`} to="/pricing">Pricing</Link>
        <Link className={`pub-link ${active("/about")}`} to="/about">About</Link>
      </nav>

      <div className="actions">
        <Link className="btn btn-ghost btn-sm" to="/signin">Sign In</Link>
        <Link className="btn btn-primary btn-sm" to="/signup">Get Started</Link>
      </div>
    </header>
  );
}
