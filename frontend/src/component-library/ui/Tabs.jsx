import { useId, useState } from 'react';
import Root from './Root.jsx';
import LoadingSkeleton from './LoadingSkeleton.jsx';
import ErrorState from './ErrorState.jsx';
import EmptyState from './EmptyState.jsx';

// children is optional. It can be a node, or a function that receives the active tab id.
export default function Tabs({ config = {}, data, loading, error, onAction, theme, children }) {
  const baseId = useId();
  const [selected, setSelected] = useState(null);
  const [lastConfigId, setLastConfigId] = useState(config.activeId);

  if (lastConfigId !== config.activeId) {
    setLastConfigId(config.activeId);
    setSelected(null);
  }

  if (loading) return <LoadingSkeleton theme={theme} config={{ lines: 1 }} />;
  if (error) return <ErrorState error={error} onAction={onAction} theme={theme} config={{ variant: 'compact' }} />;

  const tabs = Array.isArray(data) ? data.filter((t) => t && typeof t === 'object' && t.id !== undefined) : [];
  if (tabs.length === 0) return <EmptyState theme={theme} config={{ title: 'No tabs', variant: 'compact' }} />;

  const wanted = selected ?? config.activeId;
  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === wanted));
  const active = tabs[activeIndex];
  const panelId = `${baseId}-panel`;

  const select = (tab) => {
    if (tab.id === active.id) return;
    setSelected(tab.id);
    onAction?.({ type: 'tabChange', payload: { id: tab.id } });
  };

  const onKeyDown = (event) => {
    const last = tabs.length - 1;
    const next = {
      ArrowRight: activeIndex === last ? 0 : activeIndex + 1,
      ArrowLeft: activeIndex === 0 ? last : activeIndex - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.querySelectorAll('[role="tab"]')[next]?.focus();
    select(tabs[next]);
  };

  return (
    <Root name="tabs" theme={theme}>
      <div className={`cl-tablist cl-tablist--${config.variant ?? 'underline'}`} role="tablist" onKeyDown={onKeyDown}>
        {tabs.map((tab, i) => (
          <button
            key={tab.id}
            id={`${baseId}-tab-${i}`}
            type="button"
            role="tab"
            className="cl-tab"
            aria-selected={i === activeIndex}
            aria-controls={children ? panelId : undefined}
            tabIndex={i === activeIndex ? 0 : -1}
            onClick={() => select(tab)}
          >
            {tab.label}
            {tab.badge !== undefined && tab.badge !== null && <span className="cl-tab__badge">{tab.badge}</span>}
          </button>
        ))}
      </div>
      {children && (
        <div id={panelId} role="tabpanel" aria-labelledby={`${baseId}-tab-${activeIndex}`} className="cl-tabpanel">
          {typeof children === 'function' ? children(active.id) : children}
        </div>
      )}
    </Root>
  );
}
