import { get } from "../lib.js";
import useData from "./useData.js";

const COLORS = ["var(--da-primary)", "var(--da-secondary)", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

function format(value, w) {
  if (value === undefined || value === null) return "—";
  if (typeof value !== "number") return `${w.prefix || ""}${value}${w.suffix || ""}`;
  const currency = /^currency_([A-Z]{3})$/.exec(w.format || "")?.[1];
  const text = new Intl.NumberFormat(undefined, currency ? { style: "currency", currency, maximumFractionDigits: 0 } : {}).format(value);
  return `${w.prefix || ""}${text}${w.suffix || ""}`;
}

function Chart({ w, rows }) {
  const x = (r) => r[w.x_key], y = (r) => Number(r[w.y_key]) || 0;
  const max = Math.max(1, ...rows.map(y));
  if (w.type === "pie_chart") {
    const total = rows.reduce((s, r) => s + y(r), 0) || 1;
    let at = 0;
    const stops = rows.map((r, i) => `${COLORS[i % 6]} ${at}% ${(at += (y(r) / total) * 100)}%`).join(",");
    return (
      <div className="da-pie-wrap">
        <div className="da-pie" style={{ background: `conic-gradient(${stops})` }} />
        <ul>{rows.map((r, i) => <li key={x(r)}><i style={{ background: COLORS[i % 6] }} />{x(r)}: {y(r)}</li>)}</ul>
      </div>
    );
  }
  const step = 300 / rows.length;
  const points = rows.map((r, i) => [step * i + step / 2, 120 - (y(r) / max) * 105]);
  return (
    <svg viewBox="0 0 300 140" role="img" aria-label={w.title}>
      {w.type === "line_chart"
        ? <polyline fill="none" stroke="var(--da-primary)" strokeWidth="2.5" points={points.join(" ")} />
        : points.map(([px, py], i) => <rect key={i} x={px - step * 0.3} y={py} width={step * 0.6} height={120 - py} fill="var(--da-primary)" />)}
      {rows.map((r, i) => (
        <g key={x(r)}>
          {w.type === "line_chart" && <circle cx={points[i][0]} cy={points[i][1]} r="3" fill="var(--da-primary)" />}
          <text x={points[i][0]} y="135" textAnchor="middle">{String(x(r)).length > step / 5 ? String(x(r)).slice(0, Math.max(2, Math.floor(step / 5) - 1)) + "…" : x(r)}</text>
          <title>{`${x(r)}: ${y(r)}`}</title>
        </g>
      ))}
    </svg>
  );
}

export default function Widget({ w, execute }) {
  const { data, loading, error, reload } = useData(execute, w.data_source?.endpoint_id);
  const value = get(data, w.value_path || w.data_source?.field);
  const rows = Array.isArray(value) ? value : [];
  let body;
  if (loading) body = <p className="da-muted">Loading…</p>;
  else if (error) body = <p className="da-error">{error} <button onClick={reload}>Retry</button></p>;
  else if (w.type === "stat_card") body = <p className="da-stat">{format(value, w)}</p>;
  else if (w.type === "summary_card") body = <p>{format(value, w)}</p>;
  else if (w.type === "status_indicator") body = <p><span className={`da-badge da-s-${String(value).toLowerCase()}`}>{String(value ?? "—")}</span></p>;
  else if (!rows.length) body = <p className="da-muted">No data</p>;
  else if (w.type === "table") body = (
    <div className="da-scroll"><table>
      <thead><tr>{w.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
      <tbody>{rows.slice(0, 5).map((r, i) => <tr key={r.id ?? i}>{w.columns.map((c) => <td key={c.key}>{String(r[c.key] ?? "")}</td>)}</tr>)}</tbody>
    </table></div>
  );
  else if (["bar_chart", "line_chart", "pie_chart"].includes(w.type)) body = <Chart w={w} rows={rows} />;
  else body = <p className="da-muted">Unsupported widget: {w.type}</p>;
  return (
    <section className="da-card" style={{ "--span": w.layout?.span || 12 }}>
      <h3>{w.title}</h3>{body}
    </section>
  );
}
