// All column formatters in one place, plus the helpers used for sorting and search.
import StatusBadge from '../ui/StatusBadge.jsx';
import { formatNumber, formatPercent, toNumber } from '../kpi/format.js';

const NUMERIC_TYPES = ['number', 'currency', 'percentage', 'progress'];

export function isEmpty(value) {
  return value === null || value === undefined || value === '';
}

// Returns the URL only when it is safe to use, otherwise null.
export function safeUrl(value, { image = false } = {}) {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const text = value.trim();
  if (image && /^data:image\//i.test(text)) return text;
  try {
    const { protocol } = new URL(text, 'http://relative.invalid');
    const allowed = image ? ['http:', 'https:', 'blob:'] : ['http:', 'https:', 'mailto:', 'tel:'];
    return allowed.includes(protocol) ? text : null;
  } catch {
    return null;
  }
}

// Milliseconds, or null. A date without a time is read as local, so the day never shifts.
export function toTime(value) {
  if (isEmpty(value) || typeof value === 'boolean') return null;
  const dateOnly = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const time = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3])).getTime()
    : new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}

export function formatDate(value) {
  const time = toTime(value);
  if (time === null) return isEmpty(value) ? '—' : String(value);
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(time);
}

function toBoolean(value) {
  const key = String(value).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(key)) return true;
  if (['false', '0', 'no'].includes(key)) return false;
  return null;
}

// The value as plain text. Used by search and filters, so they match what is on screen.
export function toText(value, column = {}) {
  if (isEmpty(value)) return '';
  if (column.type === 'date') return formatDate(value);
  if (column.type === 'boolean') {
    const bool = toBoolean(value);
    return bool === null ? '' : bool ? 'Yes' : 'No';
  }
  if (NUMERIC_TYPES.includes(column.type)) {
    const n = toNumber(value);
    if (n === null) return String(value);
    if (column.type === 'currency') return formatNumber(n, column.currency ?? 'INR');
    if (column.type === 'number') return formatNumber(n);
    return `${formatPercent(n)}%`;
  }
  return String(value);
}

function sortKey(value, type) {
  if (isEmpty(value)) return null;
  if (NUMERIC_TYPES.includes(type)) return toNumber(value);
  if (type === 'date') return toTime(value);
  if (type === 'boolean') {
    const bool = toBoolean(value);
    return bool === null ? null : Number(bool);
  }
  return typeof value === 'number' ? value : String(value);
}

// Empty values stay at the bottom in both directions.
export function compareValues(a, b, type, direction) {
  const x = sortKey(a, type);
  const y = sortKey(b, type);
  if (x === null || y === null) return (x === null) - (y === null);
  const result = typeof x === 'number' && typeof y === 'number'
    ? x - y
    : String(x).localeCompare(String(y), 'en-IN', { numeric: true, sensitivity: 'base' });
  return direction === 'desc' ? -result : result;
}

export function Picture({ src, label, round }) {
  const url = safeUrl(src, { image: true });
  const shape = round ? 'cl-pic cl-pic--round' : 'cl-pic';
  if (url) return <img className={shape} src={url} alt={label ?? ''} loading="lazy" />;
  const initial = String(label ?? '').trim().charAt(0).toUpperCase();
  return <span className={`${shape} cl-pic--empty`} aria-hidden="true">{initial || '–'}</span>;
}

// One table cell. The "actions" type is drawn by DataTable.
export function formatCell(value, column, row, theme) {
  const { type = 'text' } = column;
  const name = row.name ?? row.title;

  if (type === 'image') return <Picture src={value} label={name} />;
  if (type === 'avatar') return <Picture src={value} label={name} round />;
  if (isEmpty(value)) return '—';

  if (type === 'badge') return <StatusBadge theme={theme} data={{ status: value }} />;
  if (type === 'link') {
    const url = safeUrl(value);
    const label = column.linkLabel ?? String(value);
    return url
      ? <a className="cl-link" href={url} target="_blank" rel="noopener noreferrer">{label}</a>
      : String(value);
  }
  if (type === 'progress') {
    const n = toNumber(value);
    if (n === null) return String(value);
    const max = toNumber(column.max) ?? 100;
    const percent = max > 0 ? Math.max(0, Math.min(100, (n / max) * 100)) : 0;
    return (
      <span className="cl-progress">
        <span
          className="cl-progress__track"
          role="progressbar"
          aria-label={column.label ?? column.key}
          aria-valuenow={Math.round(percent)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className="cl-progress__fill" style={{ width: `${percent}%` }} />
        </span>
        <span>{formatPercent(percent)}%</span>
      </span>
    );
  }
  return toText(value, column) || '—';
}
