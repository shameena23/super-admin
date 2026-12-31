import Root from './Root.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import ErrorState from './ErrorState.jsx';

export default function EmptyState({ config = {}, loading, error, onAction, theme }) {
  if (loading) return <LoadingSkeleton theme={theme} />;
  if (error) return <ErrorState error={error} onAction={onAction} theme={theme} config={{ variant: config.variant }} />;

  return (
    <Root name="empty-state" theme={theme}>
      <div className={`cl-state cl-state--${config.variant ?? 'default'}`} role="status">
        <span className="cl-state__icon" aria-hidden="true">{config.icon ?? '📭'}</span>
        <p className="cl-state__title">{config.title ?? 'No data'}</p>
        {config.message && <p className="cl-state__message">{config.message}</p>}
        {config.actionLabel && (
          <button type="button" className="cl-btn" onClick={() => onAction?.({ type: 'emptyAction', payload: null })}>
            {config.actionLabel}
          </button>
        )}
      </div>
    </Root>
  );
}
