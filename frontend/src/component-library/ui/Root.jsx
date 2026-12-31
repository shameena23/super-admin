import '../styles/variables.css';
import './ui.css';

// The common root element of every library component.
export default function Root({ name, theme, className = '', children, ...rest }) {
  return (
    <div
      {...rest}
      className={`cl-root cl-${name}${className ? ` ${className}` : ''}`}
      data-cl-theme={theme ?? 'dark'}
    >
      {children}
    </div>
  );
}
