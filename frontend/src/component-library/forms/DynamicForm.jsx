import { useId, useRef, useState } from 'react';
import Root from '../ui/Root.jsx';
import LoadingSkeleton from '../ui/LoadingSkeleton.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import Field from './Field.jsx';
import Overlay from './Overlay.jsx';
import { initialValue, outputValue, validateField } from './validation.js';
import './forms.css';

const buildValues = (fields, data) =>
  Object.fromEntries(fields.map((field) => [field.name, initialValue(field, data)]));

export default function DynamicForm({ config = {}, data, loading, error, onAction, onSubmit, theme }) {
  const id = useId();
  const formRef = useRef(null);
  const fields = Array.isArray(config.fields) ? config.fields.filter((f) => f?.name) : [];
  const layout = ['multi', 'modal', 'drawer'].includes(config.layout) ? config.layout : 'single';
  const overlay = layout === 'modal' || layout === 'drawer';
  const open = !overlay || Boolean(config.open);

  // Start again when the initial values change, or when a modal or drawer is opened again.
  const resetKey = JSON.stringify([data ?? null, fields.map((f) => [f.name, f.type, f.defaultValue ?? null]), open]);
  const fresh = () => ({ key: resetKey, values: buildValues(fields, data), errors: {} });
  const [saved, setSaved] = useState(fresh);
  const state = saved.key === resetKey ? saved : fresh();
  if (saved.key !== resetKey) setSaved(state);
  const { values, errors } = state;

  if (!open) return null;

  const change = (field, value) =>
    setSaved((old) => ({
      ...old,
      values: { ...old.values, [field.name]: value },
      errors: old.errors[field.name]
        ? { ...old.errors, [field.name]: validateField(field, value) }
        : old.errors,
    }));

  const submit = (event) => {
    event.preventDefault();
    if (loading || config.disabled) return;
    const nextErrors = {};
    fields.forEach((field, i) => {
      if (field.disabled) return;
      // A half-typed number or date has an empty value, so ask the browser.
      const element = formRef.current.querySelector(`[data-field="${i}"] input`);
      const message = element?.validity.badInput
        ? `Enter a valid ${field.type === 'date' || field.type === 'time' ? field.type : 'number'}.`
        : validateField(field, values[field.name]);
      if (message) nextErrors[field.name] = message;
    });
    setSaved((old) => ({ ...old, errors: nextErrors }));

    const firstInvalid = fields.findIndex((f) => nextErrors[f.name]);
    if (firstInvalid >= 0) {
      formRef.current.querySelector(`[data-field="${firstInvalid}"] :is(input, select, textarea)`)?.focus();
      return;
    }
    const output = Object.fromEntries(fields.map((f) => [f.name, outputValue(f, values[f.name])]));
    onSubmit?.(output);
    onAction?.({ type: 'submit', payload: output });
  };

  const close = () => onAction?.({ type: 'close', payload: null });
  const hidden = Boolean(loading || error);
  const columns = Math.max(1, Math.min(4, Math.floor(Number(config.columns)) || (layout === 'multi' ? 2 : 1)));
  const titleId = `${id}-title`;

  let body;
  if (!hidden && fields.length === 0) {
    body = <EmptyState theme={theme} config={{ title: 'No form fields', message: 'Add config.fields.' }} />;
  } else {
    // The form stays mounted while loading or on error, so typed values and files are kept.
    body = (
      <>
        {loading && <LoadingSkeleton theme={theme} config={{ variant: 'table' }} />}
        {!loading && error && <ErrorState theme={theme} error={error} onAction={onAction} />}
        <form ref={formRef} className="cl-form" noValidate onSubmit={submit} aria-label={config.title ?? 'Form'}>
          <div className="cl-form__grid" style={{ '--cl-form-columns': columns }} hidden={hidden}>
            {fields.map((field, i) => (
              <div key={field.name} data-field={i} className={field.fullWidth || ['textarea', 'multi-select'].includes(field.type) ? 'cl-form__cell cl-form__cell--wide' : 'cl-form__cell'}>
                <Field
                  field={field}
                  id={`${id}-${i}`}
                  value={values[field.name]}
                  error={errors[field.name]}
                  disabled={Boolean(config.disabled || field.disabled)}
                  currency={config.currency ?? 'INR'}
                  onChange={(value) => change(field, value)}
                />
              </div>
            ))}
          </div>
          {!(error && !loading) && (
            <div className="cl-form__footer">
              <button type="submit" className="cl-btn cl-form__submit" disabled={Boolean(loading || config.disabled)}>
                {config.submitLabel ?? 'Submit'}
              </button>
            </div>
          )}
        </form>
      </>
    );
  }

  if (overlay) {
    return (
      <Overlay kind={layout} titleId={titleId} title={config.title ?? 'Form'} theme={theme} busy={hidden} onClose={close}>
        {body}
      </Overlay>
    );
  }

  return (
    <Root name="dynamic-form" theme={theme} className="cl-form-card">
      {config.title && <h4 className="cl-form__title">{config.title}</h4>}
      {body}
    </Root>
  );
}
