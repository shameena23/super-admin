import { useState } from "react";
import { can, get } from "../lib.js";
import useData from "../widgets/useData.js";
import DynamicForm from "../forms/DynamicForm.jsx";

const SIZE = 10;

export default function DynamicResourcePage({ resource, execute, permissions, operations }) {
  const { data, loading, error, reload } = useData(execute, resource.operations?.view);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState({ key: null, dir: 1 });
  const [page, setPage] = useState(0);
  const [panel, setPanel] = useState(null); // {mode: "view" | "create" | "update", row}
  const [message, setMessage] = useState("");

  const allowed = (op) => resource.operations?.[op] && can(permissions, resource, op, operations);
  const found = get(data, resource.items_path ?? "items") ?? data;
  const all = Array.isArray(found) ? found : [];
  let rows = all.filter((r) =>
    resource.columns.some((c) => String(r[c.key] ?? "").toLowerCase().includes(search.toLowerCase())) &&
    Object.entries(filters).every(([k, v]) => !v || String(r[k]) === v));
  if (sort.key) rows = [...rows].sort((a, b) => String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? ""), undefined, { numeric: true }) * sort.dir);
  const pages = Math.max(1, Math.ceil(rows.length / SIZE));
  const current = Math.min(page, pages - 1);

  async function run(op, row, body = null) {
    const reply = await execute(resource.operations[op], { path_parameters: row ? { id: row.id } : {}, query_parameters: {}, request_body: body });
    if (reply?.status === "error") throw new Error(reply.message || "Request failed");
    setPanel(null);
    reload();
  }

  async function remove(row) {
    if (!window.confirm("Delete this record?")) return;
    try { await run("delete", row); setMessage(""); } catch (e) { setMessage(e.message); }
  }

  if (loading && !data) return <p className="da-muted">Loading…</p>;
  if (error) return <p className="da-error">{error} <button onClick={reload}>Retry</button></p>;

  return (
    <div className="da-card">
      <div className="da-tools">
        <h2>{resource.label}</h2>
        <span className="da-grow" />
        <input placeholder="Search" aria-label="Search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        {resource.columns.filter((c) => c.filter).map((c) => (
          <select key={c.key} aria-label={c.label} value={filters[c.key] || ""} onChange={(e) => { setFilters({ ...filters, [c.key]: e.target.value }); setPage(0); }}>
            <option value="">All {c.label}</option>
            {[...new Set(all.map((r) => String(r[c.key])))].map((v) => <option key={v}>{v}</option>)}
          </select>
        ))}
        {allowed("create") && <button className="da-primary" onClick={() => setPanel({ mode: "create" })}>Create</button>}
      </div>
      {message && <p className="da-error">{message}</p>}
      {!rows.length ? <p className="da-muted">No records found.</p> : (
        <div className="da-scroll"><table>
          <thead><tr>
            {resource.columns.map((c) => (
              <th key={c.key}><button onClick={() => setSort({ key: c.key, dir: sort.key === c.key ? -sort.dir : 1 })}>
                {c.label}{sort.key === c.key ? (sort.dir > 0 ? " ↑" : " ↓") : ""}
              </button></th>
            ))}
            <th>Actions</th>
          </tr></thead>
          <tbody>{rows.slice(current * SIZE, (current + 1) * SIZE).map((r, i) => (
            <tr key={r.id ?? i}>
              {resource.columns.map((c) => <td key={c.key}>{c.badge ? <span className={`da-badge da-s-${String(r[c.key]).toLowerCase()}`}>{String(r[c.key] ?? "")}</span> : String(r[c.key] ?? "")}</td>)}
              <td className="da-actions">
                <button onClick={() => setPanel({ mode: "view", row: r })}>View</button>
                {allowed("update") && <button onClick={() => setPanel({ mode: "update", row: r })}>Edit</button>}
                {allowed("delete") && <button onClick={() => remove(r)}>Delete</button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div className="da-tools">
        <button disabled={!current} onClick={() => setPage(current - 1)}>Previous</button>
        <span>Page {current + 1} of {pages}</span>
        <button disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
      </div>
      {panel && (
        <aside className="da-drawer" role="dialog" aria-label={resource.label}>
          <h3>{panel.mode === "view" ? "Details" : panel.mode === "create" ? "New record" : "Edit record"}</h3>
          {panel.mode === "view" ? (
            <>
              <dl>{Object.entries(panel.row).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>
              <button onClick={() => setPanel(null)}>Close</button>
            </>
          ) : (
            <DynamicForm fields={resource.fields || []} initial={panel.row} onCancel={() => setPanel(null)}
              onSubmit={(body) => run(panel.mode, panel.row, body)} />
          )}
        </aside>
      )}
    </div>
  );
}
