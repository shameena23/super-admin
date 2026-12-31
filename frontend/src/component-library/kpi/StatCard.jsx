import KpiShell, { TrendBadge } from './KpiShell.jsx';
import { formatValue, toNumber } from './format.js';

// Layout 1: big value. Used by Numeric, Currency, Percentage and Comparison.
export default function StatCard({
  name, comparison = false, formatDefaults, config = {}, data, loading, error, onAction, theme,
}) {
  const value = toNumber(data?.value ?? config.value);
  const previous = toNumber(data?.previousValue ?? config.previousValue);
  const variant = config.variant ?? (comparison ? 'default' : config.icon ? 'icon' : 'minimal');
  const icon = variant === 'minimal' ? null : config.icon ?? (variant === 'icon' ? '📊' : null);

  return (
    <KpiShell
      name={name} config={config} loading={loading} error={error} onAction={onAction} theme={theme}
      empty={value === null} variant={variant} icon={icon}
    >
      {value !== null && (
        <>
          <div className="cl-kpi__value">{formatValue(value, config, formatDefaults)}</div>
          {(comparison || previous !== null) && (
            <div className="cl-kpi__footer">
              <TrendBadge value={value} previous={previous} />
              {previous !== null && <span>was {formatValue(previous, config, formatDefaults)}</span>}
            </div>
          )}
        </>
      )}
    </KpiShell>
  );
}
