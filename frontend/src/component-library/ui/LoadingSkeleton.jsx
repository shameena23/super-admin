import Root from './Root.jsx';

export default function LoadingSkeleton({ config = {}, error, theme }) {
  const variant = config.variant ?? 'text';
  const defaultLines = { text: 3, card: 3, table: 5, chart: 6 }[variant] ?? 3;
  const count = Math.max(1, Math.min(20, Number(config.lines) || defaultLines));

  return (
    <Root name="loading-skeleton" theme={theme}>
      {error ? (
        <p className="cl-inline-error" role="alert">{error}</p>
      ) : (
        <div className={`cl-skeleton cl-skeleton--${variant}`} role="status">
          <span className="cl-sr-only">Loading</span>
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className="cl-skeleton__bar" aria-hidden="true" />
          ))}
        </div>
      )}
    </Root>
  );
}
