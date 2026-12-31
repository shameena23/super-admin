import { Component, useState } from 'react';
import Root from '../ui/Root.jsx';
import registry from '../registry/component-registry.json';
import { MOCKS } from '../mocks/index.js';
import { COMPONENTS } from './componentMap.js';
import './gallery.css';

const ENTRIES = registry.components;
const CATEGORIES = ['all', ...new Set(ENTRIES.map((e) => e.category))];
const SIZES = { small: 300, medium: 600, large: 960 };
const ROW_HEIGHT = 80;
const STATES = ['content', 'loading', 'error', 'empty'];

// The variant is config.layout for forms and config.variant for everything else.
const variantKey = (type) => (type === 'form.dynamic' ? 'layout' : 'variant');

function sampleConfig(entry, mock) {
  const config = { ...mock.samples[entry.type].config };
  if (entry.type.startsWith('chart.')) config.chartType = entry.type.slice('chart.'.length);
  const key = variantKey(entry.type);
  if (!entry.variants.includes(config[key])) config[key] = entry.variants[0];
  return config;
}

// A wrong value typed into the editor must not take the whole page down.
class PreviewBoundary extends Component {
  state = { message: null };

  static getDerivedStateFromError(error) {
    return { message: error.message };
  }

  // Try again after the config or state changes. Remounting here would reset the component.
  componentDidUpdate(previous) {
    if (this.state.message && previous.resetKey !== this.props.resetKey) this.setState({ message: null });
  }

  render() {
    if (!this.state.message) return this.props.children;
    return <p className="cl-gallery__invalid" role="alert">This config cannot be drawn: {this.state.message}</p>;
  }
}

function emptyProps(type, config, data) {
  const next = { ...config };
  delete next.value;
  delete next.previousValue;
  delete next.message;
  if (type === 'form.dynamic') next.fields = [];
  return { config: next, data: Array.isArray(data) ? [] : undefined };
}

// Remounted (by key) for each component and dataset, so no state is carried over.
function Preview({ entry, mock, theme, size }) {
  const initial = sampleConfig(entry, mock);
  const [config, setConfig] = useState(initial);
  const [text, setText] = useState(() => JSON.stringify(initial, null, 2));
  const [invalid, setInvalid] = useState('');
  const [state, setState] = useState('content');
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState([]);

  const apply = (next) => {
    setConfig(next);
    setText(JSON.stringify(next, null, 2));
    setInvalid('');
  };

  // Invalid JSON keeps the last good config on screen.
  const edit = (value) => {
    setText(value);
    try {
      const parsed = JSON.parse(value);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Config must be an object.');
      setConfig(parsed);
      setInvalid('');
    } catch (error) {
      setInvalid(`Invalid JSON: ${error.message}`);
    }
  };

  const onAction = (action) => {
    setLog((old) => [{ n: (old[0]?.n ?? 0) + 1, text: JSON.stringify(action) }, ...old].slice(0, 6));
    if (action.type === 'configChange') apply(action.payload);
    if (action.type === 'close') setOpen(false);
  };

  const key = variantKey(entry.type);
  const Target = COMPONENTS[entry.type];
  const overlay = entry.type === 'form.dynamic' && ['modal', 'drawer'].includes(config.layout);
  const sample = mock.samples[entry.type];
  const shown = state === 'empty' ? emptyProps(entry.type, config, sample.data) : { config, data: sample.data };
  const rows = size === 'small' ? entry.minSize.height : entry.defaultSize.height + (size === 'large' ? 1 : 0);

  return (
    <div className="cl-gallery__detail">
      <div>
        <h2 className="cl-gallery__name">{entry.name}</h2>
        <p className="cl-gallery__muted"><code>{entry.type}</code> · {entry.description}</p>
      </div>

      <div className="cl-gallery__controls">
        <label>
          Variant
          <select value={config[key] ?? ''} onChange={(e) => apply({ ...config, [key]: e.target.value })}>
            {entry.variants.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label>
          State
          <select value={state} onChange={(e) => setState(e.target.value)}>
            {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        {overlay && <button type="button" className="cl-btn" onClick={() => setOpen(true)}>Open form</button>}
      </div>

      <div className="cl-gallery__stage">
        <div className="cl-gallery__frame" style={{ width: SIZES[size], height: rows * ROW_HEIGHT }}>
          <PreviewBoundary resetKey={JSON.stringify(config) + state}>
            <Target
              config={overlay ? { ...shown.config, open } : shown.config}
              data={shown.data}
              loading={state === 'loading'}
              error={state === 'error' ? 'Sample error message' : ''}
              onAction={onAction}
              theme={theme}
            />
          </PreviewBoundary>
        </div>
      </div>

      <div className="cl-gallery__panels">
        <div>
          <h3 className="cl-gallery__heading">Config (JSON)</h3>
          <textarea
            className="cl-gallery__editor"
            aria-label="Config JSON"
            aria-invalid={invalid ? true : undefined}
            spellCheck={false}
            value={text}
            onChange={(e) => edit(e.target.value)}
          />
          {invalid && <p className="cl-gallery__invalid" role="alert">{invalid}</p>}
          <button type="button" className="cl-btn" onClick={() => apply(initial)}>Reset config</button>
        </div>
        <div>
          <h3 className="cl-gallery__heading">onAction log</h3>
          {log.length === 0 && <p className="cl-gallery__muted">No actions yet.</p>}
          <ol className="cl-gallery__log" aria-live="polite">
            {log.map((item) => <li key={item.n}><code>{item.text}</code></li>)}
          </ol>
        </div>
      </div>
    </div>
  );
}

export default function ComponentGallery() {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [type, setType] = useState(ENTRIES[0].type);
  const [mockId, setMockId] = useState(MOCKS[0].id);
  const [size, setSize] = useState('medium');
  const [theme, setTheme] = useState('dark');

  const needle = query.trim().toLowerCase();
  const list = ENTRIES.filter(
    (e) => (category === 'all' || e.category === category)
      && `${e.name} ${e.type} ${e.description}`.toLowerCase().includes(needle),
  );
  const entry = list.find((e) => e.type === type) ?? list[0];
  const mock = MOCKS.find((m) => m.id === mockId) ?? MOCKS[0];

  return (
    <Root name="gallery" theme={theme}>
      <header className="cl-gallery__header">
        <h1 className="cl-gallery__title">Component Gallery</h1>
        <div className="cl-gallery__controls">
          <label>
            Dataset
            <select value={mockId} onChange={(e) => setMockId(e.target.value)}>
              {MOCKS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </label>
          <label>
            Size
            <select value={size} onChange={(e) => setSize(e.target.value)}>
              {Object.keys(SIZES).map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <button type="button" className="cl-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? 'Light' : 'Dark'} theme
          </button>
        </div>
      </header>

      <div className="cl-gallery__categories" role="group" aria-label="Category">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" className="cl-btn" aria-pressed={c === category} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="cl-gallery__body">
        <aside className="cl-gallery__side">
          <input type="search" placeholder="Search components…" aria-label="Search components" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul>
            {list.map((e) => (
              <li key={e.type}>
                <button type="button" aria-current={e.type === entry?.type ? 'true' : undefined} onClick={() => setType(e.type)}>
                  {e.name}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <main className="cl-gallery__main">
          {entry && COMPONENTS[entry.type] && (
            <Preview key={`${entry.type}|${mock.id}`} entry={entry} mock={mock} theme={theme} size={size} />
          )}
          {entry && !COMPONENTS[entry.type] && <p>No component is mapped for {entry.type}.</p>}
          {!entry && <p className="cl-gallery__muted">No component matches the search.</p>}
        </main>
      </div>
    </Root>
  );
}
