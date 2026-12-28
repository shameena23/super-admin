import { Link, useLocation } from "react-router-dom";

export default function PublicNav() {
  const { pathname } = useLocation();
  const active = (path) => (pathname === path ? "active-link" : "");

  return (
    <header className="landing-nav">
      <Link to="/" className="brand" style={{ textDecoration: "none", color: "inherit" }}>
        <span className="brand-dot" />
        <div>
          <div className="brand-title">SuperAdmin</div>
          <div className="brand-sub">API Integration Platform</div>
        </div>
      </Link>

      <nav className="pub-links">
        <Link className={`pub-link ${active("/")}`} to="/">Home</Link>
        <Link className={`pub-link ${active("/about")}`} to="/about">About Us</Link>
        <Link className={`pub-link ${active("/how-to-register")}`} to="/how-to-register">How to Register</Link>
      </nav>

      <div className="actions">
        <Link className="btn btn-sm" to="/signin">Sign In</Link>
        <Link className="btn btn-primary btn-sm" to="/signup">Sign Up</Link>
      </div>
    </header>
  );
}
