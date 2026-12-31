import Root from './Root.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';

export default function ErrorState({ config = {}, loading, error, onAction, theme }) {
  const title = config.title ?? 'Something went wrong';
  const message = error || config.message;

  return (
    <Root name="error-state" theme={theme}>
      {loading ? (
        <LoadingSkeleton theme={theme} />
      ) : (
        <div className={`cl-state cl-state--${config.variant ?? 'default'}`} role="alert">
          <span className="cl-state__icon cl-state__icon--danger" aria-hidden="true">✖</span>
          <p className="cl-state__title">{title}</p>
          {message && <p className="cl-state__message">{message}</p>}
          {onAction && (
            <button type="button" className="cl-btn" onClick={() => onAction({ type: 'retry', payload: null })}>
              {config.retryLabel ?? 'Retry'}
            </button>
          )}
        </div>
      )}
    </Root>
  );
}
