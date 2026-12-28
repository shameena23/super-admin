import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, clearAdminKey } from "../api/client.js";
import { BrandLogo } from "../components/BrandLogo.jsx";
import ApplicationsView from "../core-platform/ApplicationsView.jsx";
import AuditLogsView from "../core-platform/AuditLogsView.jsx";
import ConnectorView from "../core-platform/ConnectorView.jsx";
import DiscoveryView from "../core-platform/DiscoveryView.jsx";
import EndpointsView from "../core-platform/EndpointsView.jsx";
import OverviewView from "../core-platform/OverviewView.jsx";

const NAV = [
  ["overview", "Overview"],
  ["applications", "Applications"],
  ["endpoints", "API Endpoints"],
  ["discovery", "Import & Discovery"],
  ["connector", "API Connector"],
  ["audit", "Audit Logs"],
];

export default function AdminDashboard({ onLogout, onToast }) {
  const [activeView, setActiveView] = useState("overview");
  const [apps, setApps] = useState([]);
  const [selectedAppId, setSelectedAppId] = useState(null);
  const [dbStatus, setDbStatus] = useState({ ok: null, label: "DB: Checking..." });

  const refreshAll = useCallback(async () => {
    api.healthDb()
      .then((res) => setDbStatus({ ok: true, label: `DB: ${res.dialect || "connected"}` }))
      .catch(() => setDbStatus({ ok: false, label: "DB: Disconnected" }));

    try {
      const list = await api.listApps();
      setApps(list);
      setSelectedAppId((prev) => prev || list[0]?.id || null);
    } catch (err) {
      onToast(err.message, "error");
    }
  }, [onToast]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  function handleLogout() {
    clearAdminKey();
    onToast("Signed out", "info");
    onLogout();
  }

  const title = NAV.find(([id]) => id === activeView)?.[1] || "Core Platform";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <BrandLogo size={28} />
          <div>
            <div className="brand-title">Super Admin</div>
            <div className="brand-sub">Platform Owner</div>
          </div>
        </div>
        <nav className="nav-list">
          {NAV.map(([id, label]) => (
            <button key={id} className={`nav-item ${activeView === id ? "active" : ""}`} onClick={() => setActiveView(id)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className={`status-pill ${dbStatus.ok === true ? "approved" : dbStatus.ok === false ? "rejected" : "pending"}`}>
            {dbStatus.label}
          </div>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <h1>{title}</h1>
          <div className="actions">
            <Link className="btn btn-sm" to="/">Onboarding Page</Link>
            <button className="btn btn-danger btn-sm" onClick={handleLogout}>Sign Out</button>
          </div>
        </header>

        <main className="content">
          {activeView === "overview" && <OverviewView apps={apps} selectedAppId={selectedAppId} onSelectApp={setSelectedAppId} onRefresh={refreshAll} onToast={onToast} />}
          {activeView === "applications" && <ApplicationsView apps={apps} onRefresh={refreshAll} onToast={onToast} />}
          {activeView === "endpoints" && <EndpointsView apps={apps} selectedAppId={selectedAppId} onSelectApp={setSelectedAppId} onToast={onToast} />}
          {activeView === "discovery" && <DiscoveryView apps={apps} selectedAppId={selectedAppId} onSelectApp={setSelectedAppId} onToast={onToast} />}
          {activeView === "connector" && <ConnectorView apps={apps} selectedAppId={selectedAppId} onSelectApp={setSelectedAppId} onToast={onToast} />}
          {activeView === "audit" && <AuditLogsView apps={apps} selectedAppId={selectedAppId} onSelectApp={setSelectedAppId} onToast={onToast} />}
        </main>
      </div>
    </div>
  );
}
