import { useCallback, useId } from 'react';
import useECharts from '../charts/useECharts.js';
import KpiShell from './KpiShell.jsx';
import { formatPercent, formatValue, percentOf, toNumber } from './format.js';

const clamp = (n) => Math.min(100, Math.max(0, n ?? 0));

function LinearMeter({ shown, text, label }) {
  return (
    <div className="cl-meter" role="progressbar" aria-labelledby={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown} aria-valuetext={text}>
      <div className="cl-meter__fill" style={{ width: `${shown}%` }} />
    </div>
  );
}

function RingMeter({ shown, text, label }) {
  return (
    <div
      className="cl-ring" role="progressbar" aria-labelledby={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown} aria-valuetext={text}
      style={{ background: `conic-gradient(var(--cl-kpi-accent) ${shown}%, var(--cl-border) 0)` }}
    >
      <span className="cl-ring__hole">{text}</span>
    </div>
  );
}

function Dial({ shown, text, variant, color, theme }) {
  const buildOption = useCallback(
    (colors) => {
      const full = variant === 'full';
      return {
        series: [{
          type: 'gauge',
          min: 0,
          max: 100,
          startAngle: full ? 90 : 200,
          endAngle: full ? -270 : -20,
          radius: full ? '95%' : '105%',
          center: ['50%', full ? '50%' : '62%'],
          progress: { show: true, width: 12, itemStyle: { color: color ?? colors.primary } },
          axisLine: { lineStyle: { width: 12, color: [[1, colors.border]] } },
          pointer: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { show: false },
          anchor: { show: false },
          detail: { offsetCenter: [0, 0], fontSize: 22, fontWeight: 700, color: colors.text, formatter: () => text },
          data: [{ value: shown }],
          silent: true,
        }],
      };
    },
    [shown, text, variant, color],
  );
  const [chartNode] = useECharts(buildOption, theme);
  return <div ref={chartNode} className="cl-kpi__gauge" role="img" aria-label={`Gauge at ${text}`} />;
}

// Layout 3: value against a total. Used by Progress (linear, ring) and Gauge (semi, full).
export default function MeterCard({ kind, config = {}, data, loading, error, onAction, theme }) {
  const labelId = useId();
  const value = toNumber(data?.value ?? config.value);
  const target = toNumber(data?.target ?? config.target);
  const max = toNumber(data?.max ?? config.max);
  const total = (kind === 'gauge' ? max ?? target : target ?? max) ?? 100;

  let variant = config.variant ?? (kind === 'gauge' ? 'semi' : 'linear');
  if (variant === 'circular') variant = 'ring';

  const percent = value === null ? null : percentOf(value, total);
  const shown = clamp(percent);
  const text = percent === null ? '—' : `${formatPercent(percent)}%`;

  return (
    <KpiShell
      name={`kpi-${kind}`} config={config} loading={loading} error={error} onAction={onAction} theme={theme}
      empty={value === null} variant={variant} icon={config.icon}
    >
      {value !== null && (
        <>
          <span id={labelId} className="cl-sr-only">{config.title ?? 'Progress'}</span>
          {kind === 'gauge' && <Dial shown={shown} text={text} variant={variant} color={config.color} theme={theme} />}
          {kind === 'progress' && variant === 'ring' && <RingMeter shown={shown} text={text} label={labelId} />}
          {kind === 'progress' && variant !== 'ring' && (
            <>
              <div className="cl-kpi__value">{text}</div>
              <LinearMeter shown={shown} text={text} label={labelId} />
            </>
          )}
          <div className="cl-kpi__footer">
            {formatValue(value, config)} of {formatValue(total, config)}
          </div>
        </>
      )}
    </KpiShell>
  );
}
