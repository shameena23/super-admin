import { useState } from 'react';
import Root from './Root.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import ErrorState from './ErrorState.jsx';
import EmptyState from './EmptyState.jsx';

const ICONS = { info: 'ℹ', success: '✓', warning: '⚠', danger: '✖' };

export default function AlertBanner({ config = {}, data, loading, error, onAction, theme }) {
  const title = data?.title ?? config.title;
  const message = data?.message ?? config.message;
  const variant = config.variant ?? 'info';
  const [dismissed, setDismissed] = useState(null);

  if (loading) return <LoadingSkeleton theme={theme} config={{ lines: 1 }} />;
  if (error) return <ErrorState error={error} onAction={onAction} theme={theme} config={{ variant: 'compact' }} />;
  if (!message) return <EmptyState theme={theme} config={{ title: 'No alerts', variant: 'compact' }} />;
  if (dismissed === message) return null;

  const dismiss = () => {
    setDismissed(message);
    onAction?.({ type: 'dismiss', payload: { title, message } });
  };

  return (
    <Root name="alert-banner" theme={theme}>
      <div
        className={`cl-banner cl-banner--${variant}`}
        role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      >
        <span className="cl-banner__icon" aria-hidden="true">{ICONS[variant] ?? ICONS.info}</span>
        <div className="cl-banner__body">
          {title && <strong>{title}</strong>}
          <span>{message}</span>
        </div>
        {config.dismissible && (
          <button type="button" className="cl-btn cl-banner__close" aria-label="Dismiss alert" onClick={dismiss}>
            ×
          </button>
        )}
      </div>
    </Root>
  );
}
