import { useState } from "react";
import { useLocation } from "react-router-dom";
import Sidebar from "./sidebar/Sidebar.jsx";

export default function DynamicAdminLayout({ config, items, base, user, toolbar, children }) {
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 700);
  const [notes, setNotes] = useState(false);
  const page = useLocation().pathname.slice(base.length).split("/").filter(Boolean);
  const { primary_color, secondary_color, mode } = config.theme || {};
  return (
    <div className={`da-root da-${config.template} ${mode === "dark" ? "da-dark" : ""} ${collapsed ? "da-collapsed" : ""}`}
      style={{ "--da-primary": primary_color, "--da-secondary": secondary_color }}>
      <header className="da-header">
        <button onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar">☰</button>
        {config.logo ? <img src={config.logo} alt="" /> : <span className="da-logo">{config.dashboard_name.charAt(0)}</span>}
        <strong>{config.dashboard_name}</strong>
        <span className="da-grow" />
        {toolbar}
        <button onClick={() => setNotes(!notes)} aria-label="Notifications" aria-expanded={notes}>🔔</button>
        {notes && <div className="da-pop">No new notifications</div>}
        <span className="da-user">👤 {user}</span>
      </header>
      <Sidebar items={items} base={base} collapsed={collapsed} />
      <main className="da-main">
        <div className="da-crumbs">{[config.dashboard_name, ...page].join(" / ")}</div>
        {children}
      </main>
    </div>
  );
}
