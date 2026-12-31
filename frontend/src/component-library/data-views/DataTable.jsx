import { useId, useState } from 'react';
import Root from '../ui/Root.jsx';
import LoadingSkeleton from '../ui/LoadingSkeleton.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { compareValues, formatCell, toText } from './formatters.jsx';
import './data-views.css';

const ACTIONS = { view: 'View', edit: 'Edit', delete: 'Delete' };
const DROPDOWN_TYPES = ['badge', 'boolean'];
const NOT_SEARCHABLE = ['image', 'avatar', 'actions'];

export default function DataTable({ config = {}, data, loading, error, onAction, onView, onEdit, onDelete, theme }) {
  const id = useId();
  const configured = Array.isArray(config.columns) ? config.columns.filter((c) => c?.key) : [];
  const configKey = JSON.stringify([configured, config.sort ?? null]);
  const fromConfig = { key: configKey, columns: configured, sort: config.sort ?? null };
  const [saved, setSaved] = useState(fromConfig);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [panelOpen, setPanelOpen] = useState(false);

  // A new config from the platform replaces the local changes.
  const current = saved.key === configKey ? saved : fromConfig;
  if (saved.key !== configKey) setSaved(fromConfig);
  const { columns, sort } = current;

  const rows = Array.isArray(data) ? data.filter((row) => row && typeof row === 'object') : [];
  const visible = columns.filter((column) => column.visible !== false);

  const title = config.title ? <h4 className="cl-dv__title">{config.title}</h4> : null;
  const frame = (body) => (
    <Root name="data-table" theme={theme} className={`cl-dv cl-dt--${config.variant ?? 'standard'}`}>
      {title}
      {body}
    </Root>
  );

  if (loading) return frame(<LoadingSkeleton theme={theme} config={{ variant: 'table' }} />);
  if (error) return frame(<ErrorState theme={theme} error={error} onAction={onAction} />);
  if (rows.length === 0) return frame(<EmptyState theme={theme} config={{ title: 'No records' }} />);
  if (columns.length === 0) {
    return frame(<EmptyState theme={theme} config={{ title: 'No columns configured', message: 'Add config.columns.' }} />);
  }

  const changeConfig = (nextColumns, nextSort) => {
    setSaved({ key: configKey, columns: nextColumns, sort: nextSort });
    const payload = { ...config, columns: nextColumns };
    if (nextSort) payload.sort = nextSort;
    else delete payload.sort;
    onAction?.({ type: 'configChange', payload });
  };
  const updateColumn = (key, changes) =>
    changeConfig(columns.map((c) => (c.key === key ? { ...c, ...changes } : c)), sort);
  const moveColumn = (index, step) => {
    const next = [...columns];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    changeConfig(next, sort);
  };
  const toggleSort = (key) => {
    let next = { key, direction: 'asc' };
    if (sort?.key === key) next = sort.direction === 'asc' ? { key, direction: 'desc' } : null;
    setPage(1);
    changeConfig(columns, next);
  };

  // Row actions
  const callbacks = { view: onView, edit: onEdit, delete: onDelete };
  const hasActionsColumn = visible.some((c) => c.type === 'actions');
  let actions = config.rowActions ?? Object.keys(ACTIONS).filter((a) => callbacks[a]);
  actions = actions.filter((a) => Object.hasOwn(ACTIONS, a));
  if (!config.rowActions && actions.length === 0 && hasActionsColumn) actions = Object.keys(ACTIONS);
  const extraActions = !columns.some((c) => c.type === 'actions') && actions.length > 0;

  const runAction = (type, row) => {
    callbacks[type]?.(row);
    onAction?.({ type, payload: row });
  };
  const actionButtons = (row, rowNumber) => (
    <span className="cl-dt__actions">
      {actions.map((type) => (
        <button
          key={type}
          type="button"
          className={`cl-btn${type === 'delete' ? ' cl-btn--danger' : ''}`}
          aria-label={`${ACTIONS[type]} ${row.name ?? row.title ?? `row ${rowNumber}`}`}
          onClick={() => runAction(type, row)}
        >
          {ACTIONS[type]}
        </button>
      ))}
    </span>
  );

  // Search, filter, sort, paginate. Hidden columns take no part.
  const searchable = visible.filter((c) => !NOT_SEARCHABLE.includes(c.type));
  const matches = (row, column, query) =>
    `${toText(row[column.key], column)} ${row[column.key] ?? ''}`.toLowerCase().includes(query);
  const query = search.trim().toLowerCase();
  let result = rows.filter((row) => {
    if (config.searchable !== false && query && !searchable.some((c) => matches(row, c, query))) return false;
    return visible.every((column) => {
      const wanted = column.filterable ? filters[column.key] : '';
      if (!wanted) return true;
      if (DROPDOWN_TYPES.includes(column.type)) return toText(row[column.key], column) === wanted;
      return matches(row, column, wanted.trim().toLowerCase());
    });
  });

  const sortColumn = visible.find((c) => c.key === sort?.key);
  if (sortColumn) {
    result = [...result].sort((a, b) => compareValues(a[sortColumn.key], b[sortColumn.key], sortColumn.type, sort.direction));
  }

  const pageSize = Math.max(1, Math.floor(Number(config.pageSize)) || 10);
  const pageCount = Math.max(1, Math.ceil(result.length / pageSize));
  const activePage = Math.min(page, pageCount);
  const start = (activePage - 1) * pageSize;
  const pageRows = result.slice(start, start + pageSize);

  const hasFilters = visible.some((c) => c.filterable);
  const setFilter = (key, value) => {
    setFilters((old) => ({ ...old, [key]: value }));
    setPage(1);
  };
  const heading = (column) => column.label ?? column.key;

  return frame(
    <>
      <div className="cl-dt__toolbar">
        {config.searchable !== false && (
          <input
            type="search"
            className="cl-input cl-dt__search"
            placeholder="Search…"
            aria-label="Search table"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        )}
        <button
          type="button"
          className="cl-btn cl-dt__columns-btn"
          aria-expanded={panelOpen}
          aria-controls={`${id}-panel`}
          onClick={() => setPanelOpen((open) => !open)}
        >
          Columns
        </button>
      </div>

      {panelOpen && (
        <ul id={`${id}-panel`} className="cl-dt__panel">
          {columns.map((column, i) => {
            const shown = column.visible !== false;
            return (
              <li key={column.key} className="cl-dt__panel-row">
                <input
                  type="checkbox"
                  checked={shown}
                  disabled={shown && visible.length === 1}
                  aria-label={`Show column ${heading(column)}`}
                  onChange={() => updateColumn(column.key, { visible: !shown })}
                />
                <input
                  key={heading(column)}
                  type="text"
                  className="cl-input"
                  defaultValue={heading(column)}
                  aria-label={`Heading for ${column.key}`}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                  onBlur={(e) => {
                    const label = e.target.value.trim();
                    if (!label) e.target.value = heading(column);
                    else if (label !== heading(column)) updateColumn(column.key, { label });
                  }}
                />
                <button type="button" className="cl-btn" disabled={i === 0} aria-label={`Move ${heading(column)} up`} onClick={() => moveColumn(i, -1)}>↑</button>
                <button type="button" className="cl-btn" disabled={i === columns.length - 1} aria-label={`Move ${heading(column)} down`} onClick={() => moveColumn(i, 1)}>↓</button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="cl-dt__scroll">
        <table className="cl-dt__table" aria-label={config.title ?? 'Data table'}>
          <thead>
            <tr>
              {visible.map((column) => {
                const sorted = sort?.key === column.key ? sort.direction : null;
                return (
                  <th key={column.key} scope="col" aria-sort={sorted ? `${sorted === 'asc' ? 'ascending' : 'descending'}` : undefined}>
                    {column.sortable && column.type !== 'actions' ? (
                      <button type="button" className="cl-dt__sort" onClick={() => toggleSort(column.key)}>
                        {heading(column)}
                        <span aria-hidden="true">{sorted === 'asc' ? ' ▲' : sorted === 'desc' ? ' ▼' : ' ↕'}</span>
                      </button>
                    ) : (
                      heading(column)
                    )}
                  </th>
                );
              })}
              {extraActions && <th scope="col">Actions</th>}
            </tr>
            {hasFilters && (
              <tr className="cl-dt__filters">
                {visible.map((column) => (
                  <th key={column.key}>
                    {column.filterable && (DROPDOWN_TYPES.includes(column.type) ? (
                      <select className="cl-input" aria-label={`Filter ${heading(column)}`} value={filters[column.key] ?? ''} onChange={(e) => setFilter(column.key, e.target.value)}>
                        <option value="">All</option>
                        {[...new Set(rows.map((row) => toText(row[column.key], column)).filter(Boolean))].sort().map((option) => (
                          <option key={option} value={option}>{option}</option>
                        ))}
                      </select>
                    ) : (
                      <input type="text" className="cl-input" placeholder="Filter" aria-label={`Filter ${heading(column)}`} value={filters[column.key] ?? ''} onChange={(e) => setFilter(column.key, e.target.value)} />
                    ))}
                  </th>
                ))}
                {extraActions && <th />}
              </tr>
            )}
          </thead>
          <tbody>
            {pageRows.map((row, i) => (
              <tr key={row.id ?? start + i}>
                {visible.map((column) => (
                  <td key={column.key} className={`cl-dt__cell--${column.type ?? 'text'}`}>
                    {column.type === 'actions' ? actionButtons(row, start + i + 1) : formatCell(row[column.key], column, row, theme)}
                  </td>
                ))}
                {extraActions && <td>{actionButtons(row, start + i + 1)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {result.length === 0 && (
        <EmptyState theme={theme} config={{ title: 'No matching records', variant: 'compact' }} />
      )}

      <div className="cl-dt__footer">
        <span role="status">
          {result.length === 0 ? '0 records' : `${start + 1}–${start + pageRows.length} of ${result.length}`}
        </span>
        <span className="cl-dt__pages">
          <button type="button" className="cl-btn" disabled={activePage === 1} onClick={() => setPage(activePage - 1)}>Previous</button>
          <span>Page {activePage} of {pageCount}</span>
          <button type="button" className="cl-btn" disabled={activePage === pageCount} onClick={() => setPage(activePage + 1)}>Next</button>
        </span>
      </div>
    </>,
  );
}
