import { applyOverrides, flatten } from "../lib.js";

export default function Studio({ config, draft, setDraft, operations, departments, panelId, setPanelId, onSave, status }) {
  const preview = applyOverrides(config, draft);
  const set = (patch) => setDraft({ ...draft, ...patch });
  const toggle = (key, id) => set({ [key]: draft[key]?.includes(id) ? draft[key].filter((x) => x !== id) : [...(draft[key] || []), id] });
  const all = applyOverrides(config, { order: draft.order }).widgets;
  const move = (i, d) => {
    const ids = all.map((w) => w.id);
    if (!ids[i + d]) return;
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    set({ order: ids });
  };
  const endpoints = [...new Set([...operations.map((o) => o.id), ...config.widgets.map((w) => w.data_source.endpoint_id)])];
  const logo = (file) => {
    if (!file) return;
    if (file.size > 40000) return window.alert("Use a logo under 40 KB.");
    const reader = new FileReader();
    reader.onload = () => set({ logo: reader.result });
    reader.readAsDataURL(file);
  };
  const color = (key, label, fallback) => (
    <label>{label}<input type="color" value={preview.theme[key] || fallback} onChange={(e) => set({ theme: { ...draft.theme, [key]: e.target.value } })} /></label>
  );
  return (
    <div className="da-studio">
      <div className="da-card da-form">
        <h2>Admin Panel Studio</h2>
        <label>Panel<select value={panelId} onChange={(e) => setPanelId(e.target.value)}>
          <option value="main">Main Admin Panel</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select></label>
        <label>Template<select value={preview.template} onChange={(e) => set({ template: e.target.value })}>
          <option value="modern">Modern</option><option value="classic">Classic</option><option value="compact">Compact</option>
        </select></label>
        {color("primary_color", "Primary colour", "#2563eb")}
        {color("secondary_color", "Secondary and sidebar colour", "#10b981")}
        <label>Appearance<select value={preview.theme.mode || "light"} onChange={(e) => set({ theme: { ...draft.theme, mode: e.target.value } })}>
          <option value="light">Light</option><option value="dark">Dark</option>
        </select></label>
        <label>Company name<input value={draft.name ?? config.dashboard_name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label>Logo<input type="file" accept="image/*" onChange={(e) => logo(e.target.files[0])} /></label>
        <h3>Sidebar labels and modules (also page titles)</h3>
        {flatten(config.navigation).map((n) => (
          <div className="da-row" key={n.id}>
            <input type="checkbox" aria-label={`Show ${n.label}`} checked={!draft.hiddenModules?.includes(n.id)} onChange={() => toggle("hiddenModules", n.id)} />
            <input aria-label={`Label for ${n.id}`} value={draft.labels?.[n.id] ?? n.label} onChange={(e) => set({ labels: { ...draft.labels, [n.id]: e.target.value } })} />
          </div>
        ))}
        <h3>Widgets</h3>
        {all.map((w, i) => (
          <div className="da-row" key={w.id}>
            <input type="checkbox" aria-label={`Show ${w.title}`} checked={!draft.hiddenWidgets?.includes(w.id)} onChange={() => toggle("hiddenWidgets", w.id)} />
            <span className="da-grow">{w.title}</span>
            <select aria-label={`Endpoint for ${w.title}`} value={draft.bindings?.[w.id] || w.data_source.endpoint_id} onChange={(e) => set({ bindings: { ...draft.bindings, [w.id]: e.target.value } })}>
              {endpoints.map((id) => <option key={id}>{id}</option>)}
            </select>
            <button aria-label="Move up" onClick={() => move(i, -1)}>↑</button>
            <button aria-label="Move down" onClick={() => move(i, 1)}>↓</button>
          </div>
        ))}
        <div className="da-actions">
          <button className="da-primary" onClick={onSave}>Save &amp; Publish</button>
          <button onClick={() => setDraft({})}>Reset</button>
        </div>
        {status && <p role="status">{status}</p>}
      </div>
    </div>
  );
}
