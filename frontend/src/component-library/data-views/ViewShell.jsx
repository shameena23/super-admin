// Shared frame, state order and field mapping for Card Grid, Timeline and List.
import Root from '../ui/Root.jsx';
import LoadingSkeleton from '../ui/LoadingSkeleton.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import './data-views.css';

export default function ViewShell({ name, config, data, loading, error, onAction, theme, children }) {
  const rows = Array.isArray(data) ? data.filter((row) => row && typeof row === 'object') : [];
  let body;
  if (loading) body = <LoadingSkeleton theme={theme} config={{ variant: 'table' }} />;
  else if (error) body = <ErrorState theme={theme} error={error} onAction={onAction} />;
  else if (rows.length === 0) body = <EmptyState theme={theme} config={{ title: 'No records' }} />;
  else body = children(rows);

  return (
    <Root name={name} theme={theme} className={`cl-dv cl-${name}--${config.variant ?? 'default'}`}>
      {config.title && <h4 className="cl-dv__title">{config.title}</h4>}
      {body}
    </Root>
  );
}

// config.fields maps each slot to a row key. The default key is the slot name.
export function pickFields(row, fields = {}) {
  const read = (slot) => row[fields[slot] ?? slot];
  return {
    title: read('title'),
    subtitle: read('subtitle'),
    image: read('image'),
    badge: read('badge'),
    date: read('date'),
    hasImage: Boolean(fields.image) || row.image !== undefined,
  };
}

// The title is a button only when the item can be opened (onView or config.clickable).
export function ItemTitle({ row, text, config, onView, onAction }) {
  const label = text === undefined || text === null || text === '' ? '—' : String(text);
  if (!onView && !config.clickable) return <span className="cl-item__title">{label}</span>;
  return (
    <button
      type="button"
      className="cl-item__title cl-item__title--button"
      onClick={() => {
        onView?.(row);
        onAction?.({ type: 'view', payload: row });
      }}
    >
      {label}
    </button>
  );
}
