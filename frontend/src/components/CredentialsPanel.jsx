import { useState } from "react";

export default function CredentialsPanel({
  credentials,
  onSave,
  onDelete,
  disabled,
}) {
  const [showForm, setShowForm] = useState(credentials.length === 0);
  const [name, setName] = useState("");
  const [authType, setAuthType] = useState("bearer");
  const [headerName, setHeaderName] = useState("Authorization");
  const [secret, setSecret] = useState("");

  function handleAuthChange(nextType) {
    setAuthType(nextType);
    setHeaderName(nextType === "api_key" ? "X-API-Key" : "Authorization");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const ok = await onSave({
      name: name.trim(),
      authentication_type: authType,
      header_name: headerName,
      secret,
    });
    if (ok) {
      setName("");
      setSecret("");
      setShowForm(false);
    }
  }

  return (
    <div className="card">
      <div className="actions" style={{ justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div className="card-title" style={{ marginBottom: 0 }}>
          Step 3: API Credentials (Encrypted at Rest)
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowForm((v) => !v)}
          disabled={disabled}
        >
          {showForm ? "Cancel" : "+ Add New Key"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card" style={{ background: "var(--surface-2)", marginBottom: 12 }}>
          <div className="form-row">
            <div>
              <label>Key Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Orders Bearer Token" />
            </div>
            <div>
              <label>Auth Type</label>
              <select value={authType} onChange={(e) => handleAuthChange(e.target.value)}>
                <option value="bearer">Bearer</option>
                <option value="api_key">API Key</option>
                <option value="basic">Basic</option>
              </select>
            </div>
            <div>
              <label>Header</label>
              <input required value={headerName} onChange={(e) => setHeaderName(e.target.value)} />
            </div>
            <div>
              <label>Secret / Token</label>
              <input required type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder="Paste key or password" />
            </div>
          </div>
          <button className="btn btn-primary btn-sm" type="submit" disabled={disabled}>
            Save Encrypted Key
          </button>
        </form>
      )}

      <div className="table-wrap">
        <table>
          <thead><tr><th>Key Name</th><th>Auth Type</th><th>Header</th><th>Secret</th><th>Action</th></tr></thead>
          <tbody>
            {credentials.map((c) => (
              <tr key={c.id}>
                <td><strong>{c.name}</strong></td>
                <td>{c.authentication_type}</td>
                <td><code>{c.header_name}</code></td>
                <td><code>{c.secret_mask || "••••••••"}</code></td>
                <td>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(c.id)} disabled={disabled}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {!credentials.length && (
              <tr><td colSpan={5} style={{ color: "var(--muted)" }}>No keys saved yet. Click "+ Add New Key" to add one.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
