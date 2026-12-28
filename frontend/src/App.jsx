import { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { api, clearAdminKey, getConfig } from "./api/client.js";
import AboutPage from "./pages/AboutPage.jsx";
import AccountHubPage from "./pages/AccountHubPage.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminLogin from "./pages/AdminLogin.jsx";
import HomePage from "./pages/HomePage.jsx";
import HowToRegisterPage from "./pages/HowToRegisterPage.jsx";
import OnboardingPage from "./pages/OnboardingPage.jsx";
import PortalPreviewPage from "./pages/PortalPreviewPage.jsx";
import PricingPage from "./pages/PricingPage.jsx";
import SignInPage from "./pages/SignInPage.jsx";

function AdminGate({ onToast }) {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    const { adminKey } = getConfig();
    if (!adminKey) {
      setStatus("guest");
      return;
    }
    api.listApps()
      .then(() => setStatus("auth"))
      .catch(() => {
        clearAdminKey();
        setStatus("guest");
      });
  }, []);

  if (status === "checking") {
    return <div className="auth-shell"><div className="card">Verifying session...</div></div>;
  }

  if (status === "guest") {
    return <AdminLogin onSuccess={() => setStatus("auth")} onToast={onToast} />;
  }

  return <AdminDashboard onLogout={() => setStatus("guest")} onToast={onToast} />;
}

export default function App() {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3500);
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/how-to-register" element={<HowToRegisterPage onToast={addToast} />} />
        <Route path="/portal/:userId/company/:appId" element={<PortalPreviewPage onToast={addToast} />} />
        <Route path="/portal/:userId" element={<AccountHubPage onToast={addToast} />} />
        <Route path="/portal" element={<AccountHubPage onToast={addToast} />} />
        <Route path="/signup" element={<OnboardingPage onToast={addToast} />} />
        <Route path="/signin" element={<SignInPage onToast={addToast} />} />
        <Route path="/admin" element={<AdminGate onToast={addToast} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <div className="toast-stack">
        {toasts.map((t) => <div key={t.id} className={`toast ${t.type}`}>{t.message}</div>)}
      </div>
    </BrowserRouter>
  );
}
