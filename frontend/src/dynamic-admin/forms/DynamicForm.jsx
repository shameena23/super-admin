import { useState } from "react";

export default function DynamicForm({ fields, initial = {}, onSubmit, onCancel }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const found = {};
    for (const f of fields) {
      const v = values[f.key];
      if (f.required && (f.type === "checkbox" ? !v : String(v ?? "").trim() === "")) found[f.key] = `${f.label} is required`;
      else if (f.type === "email" && v && !/^\S+@\S+\.\S+$/.test(v)) found[f.key] = "Enter a valid email";
    }
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = Object.fromEntries(fields.filter((f) => values[f.key] !== undefined)
      .map((f) => [f.key, f.type === "number" && values[f.key] !== "" ? Number(values[f.key]) : values[f.key]]));
    setBusy(true);
    try { await onSubmit(body); } catch (err) { setErrors({ form: err.message }); }
    setBusy(false);
  }

  return (
    <form className="da-form" onSubmit={submit} noValidate>
      {fields.map((f) => {
        const props = {
          id: "da-f-" + f.key, value: values[f.key] ?? "",
          onChange: (e) => setValues({ ...values, [f.key]: e.target.value }),
        };
        return (
          <label key={f.key} htmlFor={props.id}>
            {f.label}{f.required && " *"}
            {f.type === "select" ? <select {...props}><option value="">Select…</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
              : f.type === "textarea" ? <textarea {...props} />
              : f.type === "checkbox" ? <input id={props.id} type="checkbox" checked={!!values[f.key]} onChange={(e) => setValues({ ...values, [f.key]: e.target.checked })} />
              : <input {...props} type={f.type || "text"} />}
            {errors[f.key] && <span className="da-error">{errors[f.key]}</span>}
          </label>
        );
      })}
      {errors.form && <p className="da-error">{errors.form}</p>}
      <div className="da-actions"><button className="da-primary" disabled={busy}>Save</button><button type="button" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}
