// Number helpers shared by all KPI cards.
const LOCALE = 'en-IN';

// APIs often send numbers as strings. Returns null when there is no usable number.
export function toNumber(value) {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function formatNumber(value, currency) {
  if (currency) {
    try {
      return new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(value);
    } catch {
      // Not a valid currency code: show the code next to a plain number.
      return `${currency} ${formatNumber(value)}`;
    }
  }
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 }).format(value);
}

export function formatPercent(value) {
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 }).format(value);
}

// value with the currency (if any), prefix and suffix from config.
export function formatValue(value, config, defaults = {}) {
  const currency = config.currency ?? defaults.currency;
  const suffix = config.suffix ?? defaults.suffix ?? '';
  return `${config.prefix ?? ''}${formatNumber(value, currency)}${suffix}`;
}

// percent is null when a percentage cannot be calculated (previous value 0 or missing).
export function getChange(value, previous) {
  if (value === null || previous === null) return null;
  if (previous === 0) {
    if (value === 0) return { direction: 'flat', percent: 0 };
    return { direction: value > 0 ? 'up' : 'down', percent: null };
  }
  const percent = ((value - previous) / Math.abs(previous)) * 100;
  const direction = percent > 0 ? 'up' : percent < 0 ? 'down' : 'flat';
  return { direction, percent };
}

export function percentOf(value, total) {
  return total > 0 ? (value / total) * 100 : null;
}
