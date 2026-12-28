import { useEffect, useState } from "react";
import { api } from "../api/client.js";

export default function CredentialsModal({ app, onClose, onToast }) {
  const prefix = `CUSTOMER_API_${app.id.toUpperCase()}_`;
  const [authType, setAuthType] = useState("api_key");
  const [headerName, setHeaderName] = useState("Authorization");
  const [envVar, setEnvVar] = useState(`${prefix}KEY`);

  useEffect(() => {
    api.getCredentials(app.id)
      .then((c) => {
        setAuthType(c.authentication_type || "api_key");
        setHeaderName(c.header_name || "Authorization");
        setEnvVar(c.environment_variable || `${prefix}KEY`);
      })
      .catch(() => {});
  }, [app.id, prefix]);

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await api.saveCredentials(app.id, {
        authentication_type: authType,
        header_name: headerName,
        environment_variable: envVar,
      });
      onToast("Credentials saved", "success");
      onClose();
    } catch (err) {
      onToast(err.message, "error");
    }
  }

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card">
        <div className="modal-header">
          <h3>Credentials — {app.name}</h3>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div>
              <label>Auth Type</label>
              <select value={authType} onChange={(e) => setAuthType(e.target.value)}>
                <option value="api_key">API Key</option>
                <option value="bearer">Bearer</option>
                <option value="basic">Basic</option>
              </select>
            </div>
            <div>
              <label>Header Name</label>
              <input value={headerName} onChange={(e) => setHeaderName(e.target.value)} required />
            </div>
          </div>
          <div className="form-row">
            <div>
              <label>Env Variable (must start with {prefix})</label>
              <input value={envVar} onChange={(e) => setEnvVar(e.target.value)} required />
            </div>
          </div>
          <button className="btn btn-primary" type="submit">Save Credentials</button>
        </form>
      </div>
    </div>
  );
}
