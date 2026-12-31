import { useId } from 'react';
import Root from './Root.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import ErrorState from './ErrorState.jsx';
import EmptyState from './EmptyState.jsx';

export default function SectionContainer({ config = {}, loading, error, onAction, theme, children }) {
  const titleId = useId();
  let body = children;

  if (loading) body = <LoadingSkeleton theme={theme} config={{ variant: 'card' }} />;
  else if (error) body = <ErrorState error={error} onAction={onAction} theme={theme} />;
  else if (!children) body = <EmptyState theme={theme} config={{ title: 'Nothing here yet', variant: 'compact' }} />;

  return (
    <Root name="section-container" theme={theme}>
      <section
        className={`cl-section cl-section--${config.variant ?? 'plain'}`}
        aria-labelledby={config.title ? titleId : undefined}
      >
        {config.title && <h3 id={titleId} className="cl-section__title">{config.title}</h3>}
        {config.subtitle && <p className="cl-section__subtitle">{config.subtitle}</p>}
        <div className="cl-section__body">{body}</div>
      </section>
    </Root>
  );
}
