import KpiShell from './KpiShell.jsx';
import { formatValue, toNumber } from './format.js';

const STATES = {
  ok: { icon: '✓', label: 'OK' },
  warning: { icon: '⚠', label: 'Warning' },
  critical: { icon: '✖', label: 'Critical' },
  unset: { icon: '•', label: 'No threshold set' },
};

function getState(value, warningAt, criticalAt, direction, variant) {
  if (warningAt === null && criticalAt === null) return variant === 'warning' ? 'warning' : 'unset';
  const crossed = (limit) => limit !== null && (direction === 'below' ? value <= limit : value >= limit);
  if (crossed(criticalAt)) return 'critical';
  if (crossed(warningAt)) return 'warning';
  return 'ok';
}

// Layout 4: value with a state. The state is shown by icon and text, not only by colour.
export default function AlertCard({ config = {}, data, loading, error, onAction, theme }) {
  const value = toNumber(data?.value ?? config.value);
  const variant = config.variant ?? 'warning';
  const direction = config.direction ?? (variant === 'low-stock' ? 'below' : 'above');
  const criticalAt = toNumber(config.criticalAt);
  // target is the older name for the warning limit and still works.
  const warningAt = toNumber(config.warningAt ?? data?.target ?? config.target);

  const state = value === null ? 'unset' : getState(value, warningAt, criticalAt, direction, variant);
  const { icon, label } = STATES[state];
  const word = direction === 'below' ? 'at or below' : 'at or above';
  const limits = [
    warningAt !== null && `Warning ${word} ${formatValue(warningAt, config)}`,
    criticalAt !== null && `Critical ${word} ${formatValue(criticalAt, config)}`,
  ].filter(Boolean);

  return (
    <KpiShell
      name="kpi-alert" config={config} loading={loading} error={error} onAction={onAction} theme={theme}
      empty={value === null} variant={variant} icon={config.icon} className={`cl-alert--${state}`}
    >
      {value !== null && (
        <>
          <div className="cl-kpi__value">{formatValue(value, config)}</div>
          <div className="cl-alert__state" role="status">
            <span aria-hidden="true">{icon}</span>{' '}
            {state === 'warning' && variant === 'low-stock' ? 'Low stock' : label}
          </div>
          {limits.length > 0 && <div className="cl-kpi__footer">{limits.join(' · ')}</div>}
        </>
      )}
    </KpiShell>
  );
}
