import Root from '../ui/Root.jsx';
import LoadingSkeleton from '../ui/LoadingSkeleton.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { formatPercent, getChange } from './format.js';
import './kpi.css';

// Card frame and state order (loading, error, empty, content) for every KPI card.
export default function KpiShell({
  name, config, loading, error, onAction, theme, empty, variant, icon, className = '', children,
}) {
  let body;
  if (loading) body = <LoadingSkeleton theme={theme} config={{ variant: 'card' }} />;
  else if (error) body = <ErrorState theme={theme} error={error} onAction={onAction} config={{ variant: 'compact' }} />;
  else if (empty) body = <EmptyState theme={theme} config={{ variant: 'compact' }} />;
  else body = children;

  return (
    <Root
      name={name}
      theme={theme}
      className={`cl-kpi cl-kpi--${variant}${className ? ` ${className}` : ''}`}
      style={config.color ? { '--cl-kpi-accent': config.color } : undefined}
    >
      {(config.title || icon) && (
        <div className="cl-kpi__header">
          <span className="cl-kpi__title">{config.title}</span>
          {icon && <span className="cl-kpi__icon" aria-hidden="true">{icon}</span>}
        </div>
      )}
      {body}
    </Root>
  );
}

const ARROWS = { up: '▲', down: '▼', flat: '▬' };
const WORDS = { up: 'Up', down: 'Down', flat: 'No change' };

export function TrendBadge({ value, previous }) {
  const change = getChange(value, previous);
  if (!change) return <span className="cl-trend cl-trend--flat">No previous data</span>;

  const { direction, percent } = change;
  return (
    <span className={`cl-trend cl-trend--${direction}`}>
      <span aria-hidden="true">{ARROWS[direction]} </span>
      <span className="cl-sr-only">{WORDS[direction]} </span>
      {percent === null ? 'from 0' : `${formatPercent(Math.abs(percent))}%`}
    </span>
  );
}
