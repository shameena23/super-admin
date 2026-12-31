import { useCallback } from 'react';
import useECharts from '../charts/useECharts.js';
import KpiShell, { TrendBadge } from './KpiShell.jsx';
import { formatValue, toNumber } from './format.js';

// Layout 2: value with a mini trend line.
export default function TrendCard({ config = {}, data, loading, error, onAction, theme }) {
  const trend = (Array.isArray(data?.trend) ? data.trend : []).map(toNumber).filter((n) => n !== null);
  const value = toNumber(data?.value ?? config.value) ?? trend.at(-1) ?? null;
  const previous = toNumber(data?.previousValue ?? config.previousValue);
  const variant = config.variant ?? 'line';
  const trendKey = trend.join(',');

  const buildOption = useCallback(
    (colors) => {
      const points = trendKey === '' ? [] : trendKey.split(',').map(Number);
      const color = config.color ?? colors.primary;
      return {
        grid: { left: 4, right: 4, top: 4, bottom: 4 },
        xAxis: { type: 'category', show: false, boundaryGap: false, data: points.map((_, i) => i) },
        yAxis: { type: 'value', show: false, scale: true },
        series: [{
          type: 'line',
          data: points,
          smooth: true,
          showSymbol: points.length === 1,
          silent: true,
          lineStyle: { color, width: 2 },
          itemStyle: { color },
          areaStyle: variant === 'area' ? { color, opacity: 0.2 } : undefined,
        }],
      };
    },
    [trendKey, variant, config.color],
  );
  const [chartNode] = useECharts(buildOption, theme);

  return (
    <KpiShell
      name="kpi-sparkline" config={config} loading={loading} error={error} onAction={onAction} theme={theme}
      empty={value === null} variant={variant} icon={config.icon}
    >
      {value !== null && (
        <>
          <div className="cl-kpi__value">{formatValue(value, config)}</div>
          {previous !== null && (
            <div className="cl-kpi__footer"><TrendBadge value={value} previous={previous} /></div>
          )}
          {trend.length > 0 ? (
            <div
              ref={chartNode}
              className="cl-kpi__sparkline"
              role="img"
              aria-label={`Trend over ${trend.length} points, from ${formatValue(trend[0], config)} to ${formatValue(trend.at(-1), config)}`}
            />
          ) : (
            <div className="cl-kpi__footer">No trend data</div>
          )}
        </>
      )}
    </KpiShell>
  );
}
