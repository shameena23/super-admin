// Portal for the modal and drawer layouts: focus handling, Escape and close button.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Root from '../ui/Root.jsx';

const FOCUSABLE = 'input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])';

export default function Overlay({ kind, titleId, title, theme, busy, onClose, children }) {
  const panel = useRef(null);

  const focusable = () =>
    [...panel.current.querySelectorAll(FOCUSABLE)].filter((el) => !el.matches(':disabled') && el.offsetParent !== null);

  // Focus the first field on open and give focus back on close.
  useEffect(() => {
    const opener = document.activeElement;
    const items = focusable();
    (items.find((el) => !el.classList.contains('cl-overlay__close')) ?? items[0] ?? panel.current).focus();
    return () => opener?.focus?.();
  }, []);

  // Fields are hidden while busy, so keep the focus inside the dialog.
  useEffect(() => {
    if (busy) panel.current.focus();
  }, [busy]);

  const onKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusable();
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <Root name="dynamic-form" theme={theme} className={`cl-overlay cl-overlay--${kind}`}>
      {/* A click on the backdrop does not close, so typed values are not lost by accident. */}
      <div className="cl-overlay__backdrop" onMouseDown={(e) => e.target === e.currentTarget && e.preventDefault()}>
        <div
          ref={panel}
          className="cl-overlay__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onKeyDown={onKeyDown}
        >
          <div className="cl-overlay__header">
            <h4 id={titleId} className="cl-form__title">{title}</h4>
            <button type="button" className="cl-btn cl-overlay__close" aria-label="Close" onClick={onClose}>×</button>
          </div>
          {children}
        </div>
      </div>
    </Root>,
    document.body,
  );
}
