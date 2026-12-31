// Draws one field from its config.
import { NUMBER_TYPES, limits } from './validation.js';

function symbolOf(currency) {
  try {
    const parts = new Intl.NumberFormat('en-IN', { style: 'currency', currency }).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}

export default function Field({ field, id, value, error, disabled, currency, onChange }) {
  const { name, type = 'text', placeholder, required } = field;
  const label = field.label ?? name;
  const options = Array.isArray(field.options) ? field.options : [];
  const errorId = `${id}-error`;
  const describedBy = error ? errorId : undefined;
  const mark = required && <span className="cl-field__required" aria-hidden="true"> *</span>;
  const message = error && <p id={errorId} className="cl-field__error" role="alert">{error}</p>;
  const wide = field.fullWidth || type === 'textarea' || type === 'multi-select';
  const className = `cl-field cl-field--${type}${wide ? ' cl-field--wide' : ''}${error ? ' cl-field--invalid' : ''}`;

  if (type === 'radio' || type === 'multi-select') {
    const multi = type === 'multi-select';
    const toggle = (option) => {
      if (!multi) return onChange(option.value);
      const chosen = value.includes(option.value)
        ? value.filter((v) => v !== option.value)
        : [...value, option.value];
      return onChange(chosen);
    };
    return (
      <fieldset className={className} disabled={disabled} aria-describedby={describedBy}>
        <legend className="cl-field__label">{label}{mark}</legend>
        <div className="cl-field__options">
          {options.map((option) => (
            <label key={String(option.value)} className="cl-check">
              <input
                type={multi ? 'checkbox' : 'radio'}
                name={id}
                checked={multi ? value.includes(option.value) : value === option.value}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                onChange={() => toggle(option)}
              />
              {option.label}
            </label>
          ))}
        </div>
        {message}
      </fieldset>
    );
  }

  const shared = {
    id,
    name: id,
    disabled,
    'aria-required': required || undefined,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy,
  };

  if (type === 'checkbox' || type === 'toggle') {
    return (
      <div className={className}>
        <label className="cl-check" htmlFor={id}>
          <input
            {...shared}
            type="checkbox"
            role={type === 'toggle' ? 'switch' : undefined}
            className={type === 'toggle' ? 'cl-toggle' : undefined}
            checked={value}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span>{label}{mark}</span>
        </label>
        {message}
      </div>
    );
  }

  let control;
  if (type === 'textarea') {
    control = (
      <textarea {...shared} className="cl-control" rows={field.rows ?? 4} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    );
  } else if (type === 'select') {
    const selected = options.findIndex((o) => o.value === value);
    control = (
      <select
        {...shared}
        className="cl-control"
        value={selected < 0 ? '' : String(selected)}
        onChange={(e) => onChange(e.target.value === '' ? '' : options[Number(e.target.value)].value)}
      >
        <option value="">{placeholder ?? 'Select…'}</option>
        {options.map((option, i) => (
          <option key={String(option.value)} value={String(i)}>{option.label}</option>
        ))}
      </select>
    );
  } else if (type === 'file') {
    control = (
      <input {...shared} className="cl-control" type="file" accept={field.accept} onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
    );
  } else {
    const numeric = NUMBER_TYPES.includes(type);
    const ranged = numeric || type === 'date' || type === 'time';
    const { min, max } = limits(field);
    control = (
      <input
        {...shared}
        className="cl-control"
        type={numeric ? 'number' : ['email', 'tel', 'password', 'date', 'time'].includes(type) ? type : 'text'}
        min={ranged ? min : undefined}
        max={ranged ? max : undefined}
        step={numeric ? field.step ?? 'any' : undefined}
        autoComplete={field.autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  const prefix = type === 'currency' ? symbolOf(field.currency ?? currency) : null;
  const suffix = type === 'percentage' ? '%' : null;

  return (
    <div className={className}>
      <label className="cl-field__label" htmlFor={id}>{label}{mark}</label>
      <div className="cl-field__control">
        {prefix && <span className="cl-field__affix" aria-hidden="true">{prefix}</span>}
        {control}
        {suffix && <span className="cl-field__affix" aria-hidden="true">{suffix}</span>}
      </div>
      {message}
    </div>
  );
}
