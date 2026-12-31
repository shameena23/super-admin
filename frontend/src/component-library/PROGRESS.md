# Component Library: Progress

Branch: `feat/aadharshini-component-library` (based on `feat/api-integration`, commit fe8e58a)

## Parts
| Part | Work | Status |
|---|---|---|
| 1 | Folders, CSS variables, registry, install echarts | Done |
| 2 | Supporting UI (7) and KPI cards (8) | Done |
| 3 | `<EChartWidget />` and 13 chart types | Done |
| 4 | Data table, card grid, timeline, list | Done |
| 5 | Dynamic form | Done |
| 6 | Component gallery and 4 mock datasets | Done |
| 7 | Cleanup, responsiveness, README.md | Done |

## Files created
- Part 1: `index.js`, `PROGRESS.md`, `registry/component-registry.json` (33 entries), `styles/variables.css`
- Part 2 `ui/`: `Root.jsx`, `StatusBadge.jsx`, `AlertBanner.jsx`, `Tabs.jsx`, `LoadingSkeleton.jsx`,
  `EmptyState.jsx`, `ErrorState.jsx`, `SectionContainer.jsx`, `ui.css`
- Part 2 `kpi/`: `cards.jsx` (8 cards), `StatCard.jsx`, `TrendCard.jsx`, `MeterCard.jsx`, `AlertCard.jsx`,
  `KpiShell.jsx`, `format.js`, `kpi.css`
- Part 2 `charts/`: `useECharts.js`
- Part 3 `charts/`: `EChartWidget.jsx`, `builders.js`, `charts.css`; `useECharts.js` gained an `onClick` argument
- Part 4 `data-views/`: `DataTable.jsx`, `CardGrid.jsx`, `ActivityTimeline.jsx`, `ListView.jsx`,
  `ViewShell.jsx`, `formatters.jsx`, `data-views.css`
- Part 5 `forms/`: `DynamicForm.jsx`, `Field.jsx`, `Overlay.jsx`, `validation.js`, `forms.css`
- Part 6 `mocks/`: `createMock.js`, `education.js`, `ecommerce.js`, `food.js`, `inventory.js`, `index.js`
- Part 6 `gallery/`: `ComponentGallery.jsx`, `componentMap.js`, `gallery.css`, `index.html`, `main.jsx`, `vite.config.js`
- Shared files changed: `frontend/package.json`, `frontend/package-lock.json` (echarts ^6.1.0, Part 1 only)

## Grid unit
`defaultSize` and `minSize` use a 12-column grid. `width` is in columns, `height` is in rows.
Suggested row height is 80px. The team can change these.

## Common contract
- Props: `{ config, data, loading, error, onAction, theme }`. `theme`: `'dark'` (default) or `'light'`. `error` is a string.
- Root: `<div className="cl-root cl-<name>" data-cl-theme={theme ?? 'dark'}>`. Parents and portals pass `theme` on.
- State order: loading, error, empty, content.
- `onAction({ type, payload })`. IDs from `useId()`.
- Import `../styles/variables.css` in each component. The host app does not load it.
- No new npm packages except `echarts` without approval.

## Data shapes
- KPI: `data = { value, previousValue, target, max, trend: [] }`; `config = { title, icon, color, prefix, suffix, variant }`. A missing data value may fall back to `config`.
- Percentages are 0 to 100, not 0 to 1.
- Progress: percent = `value / (target ?? max ?? 100)`. Gauge: `max` defaults to 100.
- Alert: `config.warningAt`, `config.criticalAt`, `config.direction` (`below` or `above`, inclusive).
  Default direction: `below` for `low-stock`, otherwise `above`. `target` works as `warningAt`.
  With no limits, `warning` variant shows Warning; other variants show "No threshold set".
- Currency: `config.currency` (default `INR` on the currency card; other cards use it only if given).
  Locale is `en-IN`. Do not also put the currency symbol in `prefix`.
- Percentage card adds `%` unless `config.suffix` is set.
- Progress variants are `linear` and `ring` (`circular` is also accepted). Gauge: `semi`, `full`.
- Sparkline needs `trend`; `value` defaults to the last trend point.
- `onAction` types: `retry`, `emptyAction`, `dismiss`, `tabChange` (`payload: { id }`).
- `useECharts(buildOption, theme)` returns `[setNode, chartRef]`; wrap `buildOption` in `useCallback`.
- `config.chartType` is required: registry `type` without `chart.`. Unknown or missing shows an error state.
- Series names are the `yFields` names. Radar: one row per measure (at least 3), `config.max` optional.
- Negative values are left out of pie, doughnut and funnel.
- Click: `onAction({ type: 'pointClick', payload: { chartType, dataIndex, name, value, row, seriesName? } })`.
  Radar `row` is `null`.
- Chart palette order changed in Part 3 (both themes) so neighbouring series are easier to tell apart.
- Charts need a parent with a height to fill; otherwise the plot is 180px tall (was 240px; lowered in Part 6 so charts fit `minSize`).
- Tooltips use `renderMode: 'richText'`, so API text is never read as HTML. Keep this.
- Charts: `data` is an array of rows. Gauge: `data = { value, max }`.
- Chart field defaults when `config` does not name them (same as `requiredDataFields`):
  line, area, bar, radar: `xField: "label"`, `yFields: ["value"]`;
  pie, doughnut, funnel: `nameField: "name"`, `valueField: "value"`;
  scatter: `xField: "x"`, `yFields: ["y"]`, `nameField: "name"`;
  heatmap: `xField: "x"`, `yField: "y"`, `valueField: "value"`.
- Table and views: rows each have `id`. `config.columns = [{ key, label, type, visible, sortable, filterable }]`.
- Views: `config.fields = { title, subtitle, image, badge, date }`, each a row key. Default key is the same name.
- Table `rowActions` (`view`, `edit`, `delete`) are sent through `onAction` with the row as payload.
- Form: `config = { title, layout, columns, submitLabel, fields: [...] }`; `data` = initial values; `onSubmit(values)`.
- Form `variants` in the registry are the values of `config.layout`.
- UI: badge `data = { status, label }`; banner `data = { title, message }`; tabs `data = [{ id, label, badge }]`.

## Part 4 decisions
- `configChange` is sent for column show/hide, rename, reorder and sort (`config.sort = { key, direction }`).
  Search, filters and page are temporary and are not sent.
- Row actions: `config.rowActions`; if missing, the actions that have a callback. Delete has no confirm step,
  so the platform must confirm.
- Column options: `currency` (default `INR`), `max` (progress, default 100), `linkLabel`.
- Badge and boolean filters are dropdowns, other filters are text. Hidden columns are not searched or filtered.
- Views: a title is clickable only with `onView` or `config.clickable`. Timeline `config.order`: `desc` (default) or `asc`.
- Safe links: `http`, `https`, `mailto`, `tel`, relative. Images also allow `blob` and `data:image/`.

## Part 5 decisions
- `config.layout`: `single` (default), `multi`, `modal`, `drawer`. These are the registry variants
  (the earlier `single-column` and `multi-column` names were changed to match the shared contract).
- Modal and drawer need `config.open`. The platform closes them after `onAction({ type: 'close' })`.
  A backdrop click does not close. Reopening resets the values.
- `onSubmit(values)` is called, and also `onAction({ type: 'submit', payload: values })`.
- Output: empty number is `null`, date `YYYY-MM-DD`, time `HH:MM`, file `File` or `null`.
- Disabled fields are not validated, but their values are still sent.
- While `loading` or `error`, fields are hidden but kept, so typed values are not lost.
- Extra field options: `currency`, `accept`, `rows`, `step`, `autoComplete`, `fullWidth`. Form: `disabled`, `currency`.
- The platform sets `loading` while saving. There is no file size check.

## Part 6 decisions
- Gallery: `npm run dev`, then `http://localhost:3000/src/component-library/gallery/index.html`.
- Each mock gives `samples[type] = { config, data }` for every registry type. A new registry entry needs a
  sample in `createMock.js` and a line in `componentMap.js`.
- `gallery/vite.config.js` is needed only for the build check; without it the built page fails.
- `minSize.height` of empty and error state is now 3. Alert banner and tabs wrap at 300px wide and scroll
  a few pixels in the Small size.
- `index.js` also exports `ComponentGallery`, `COMPONENTS` and `MOCKS`.

## Part 7
- Added `README.md` and a `ChartWidget` alias (the brief uses that name).
- Fixed: Tabs crashed on `null` items; table crashed if `columns` was not a list; gauge chart value
  crowded its 0 and max labels in small boxes.
- Fixed: the gallery remounted the preview on each config change, which closed the table's column panel.
- Checked at 320, 768 and 1280px in both themes with two copies of every component.

## Watch out
- `frontend/src/index.css` and `components.css` style bare `input`, `select`, `textarea`, `label`, `table`, `th`, `td`
  and reset `*`. These reach into library components. Set those styles again with `.cl-*` classes,
  and test the light theme inside the real app.
- ECharts cannot use `var(--cl-*)` on canvas. Read the values with `getComputedStyle` on the component root.

## Open items
- Legends show raw field names (`reorderLevel`). Ask the TL whether series labels are needed in config.
- Trend badge is green for up and red for down. For values where down is good (delivery time), ask the TL
  whether a config option is needed.
- Ask the TL to confirm the grid unit and the chart field defaults.
- Tell the TL about the `package.json` and lockfile change.
- `frontend/.vite/` is committed on `feat/api-integration`. It is probably unintended. Not ours to change.
