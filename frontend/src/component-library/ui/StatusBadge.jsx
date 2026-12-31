import Root from './Root.jsx';

const ICONS = { neutral: '•', info: 'ℹ', success: '✓', warning: '⚠', danger: '✖' };

// Used only when config.variant is not given.
const GUESS = {
  success: ['active', 'approved', 'completed', 'delivered', 'paid', 'present', 'in stock'],
  warning: ['pending', 'processing', 'low stock', 'delayed', 'paused'],
  danger: ['rejected', 'failed', 'cancelled', 'out of stock', 'absent', 'overdue', 'disabled'],
};

function guessVariant(status) {
  const key = String(status).trim().toLowerCase();
  return Object.keys(GUESS).find((v) => GUESS[v].includes(key)) ?? 'neutral';
}

export default function StatusBadge({ config = {}, data, loading, error, theme }) {
  const status = data?.status;
  let content;

  if (loading) {
    content = <span className="cl-badge cl-badge--neutral">Loading…</span>;
  } else if (error) {
    content = <span className="cl-badge cl-badge--danger" title={error}>✖ Error</span>;
  } else if (status === undefined || status === null || status === '') {
    content = <span className="cl-badge cl-badge--neutral">—</span>;
  } else {
    const variant = config.variant ?? guessVariant(status);
    content = (
      <span className={`cl-badge cl-badge--${variant}`}>
        <span aria-hidden="true">{ICONS[variant] ?? ICONS.neutral}</span> {data.label ?? String(status)}
      </span>
    );
  }

  return <Root name="status-badge" theme={theme}>{content}</Root>;
}
