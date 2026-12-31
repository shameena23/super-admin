# Component Library

Reusable React components for Super Admin dashboards. Every component is driven by JSON config and data.
`registry/component-registry.json` describes them for the AI engine.

## Setup

The library lives in `frontend/src/component-library/` and uses React 19 and Apache ECharts.

```bash
cd frontend
npm install
npm install echarts@^6.1.0   # skip if package.json already lists it
```

Import from the single export point. CSS is imported by the components themselves.

```js
import { DataTable, EChartWidget } from './component-library';
```

## Gallery

```bash
cd frontend
npm run dev
```

Open `http://localhost:3000/src/component-library/gallery/index.html`. The gallery has category buttons,
search, variants, three sizes, light and dark themes, a JSON config editor, four mock datasets
(Education, E-Commerce, Food Ordering, Inventory), loading/error/empty views and an `onAction` log.

Build check:

```bash
npx vite build src/component-library/gallery --outDir ../../../node_modules/.cl-gallery
```

## Shared props

| Prop | Meaning |
|---|---|
| `config` | How the component looks and which fields it reads |
| `data` | The values or rows to show |
| `loading` | Shows a skeleton |
| `error` | A string; shows the error state |
| `onAction` | Called as `onAction({ type, payload })` |
| `theme` | `'dark'` (default) or `'light'` |

State order is loading, error, empty, content. Give the parent a height when a component should fill a box.

| `onAction` type | Sent by |
|---|---|
| `retry` | error states |
| `emptyAction`, `dismiss`, `tabChange` | empty state, alert banner, tabs |
| `pointClick` | charts |
| `configChange` | table (columns or sort changed; save the payload) |
| `view`, `edit`, `delete` | table rows; `view` also from card grid, timeline and list |
| `submit`, `close` | forms |

## Integration examples

`theme`, `loading`, `error` and `onAction` work the same everywhere, so most examples leave them out.

### KPI cards

```jsx
<NumericCard config={{ title: 'Students', icon: '🎓', variant: 'icon' }} data={{ value: 1248 }} />
<CurrencyCard config={{ title: 'Revenue', currency: 'INR', variant: 'highlighted' }} data={{ value: 1284500 }} />
<PercentageCard config={{ title: 'Attendance' }} data={{ value: 91.4, previousValue: 88 }} />
<ComparisonCard config={{ title: 'Orders' }} data={{ value: 2140, previousValue: 1985 }} />
<SparklineCard config={{ title: 'Visitors', variant: 'area' }} data={{ trend: [9, 10, 8, 12] }} />
<ProgressCard config={{ title: 'Target', variant: 'ring' }} data={{ value: 65, target: 100 }} />
<GaugeCard config={{ title: 'Capacity', variant: 'semi' }} data={{ value: 780, max: 1000 }} />
<AlertCard config={{ title: 'Stock left', variant: 'low-stock', warningAt: 20, criticalAt: 5 }} data={{ value: 4 }} />
```

### Charts

One widget, chosen by `config.chartType`. `ChartWidget` is another name for `EChartWidget`.

```jsx
<EChartWidget config={{ chartType: 'line', xField: 'month', yFields: ['sales'], variant: 'smooth' }} data={rows} />
<EChartWidget config={{ chartType: 'area', xField: 'month', yFields: ['sales', 'returns'], variant: 'stacked' }} data={rows} />
<EChartWidget config={{ chartType: 'bar', xField: 'month', yFields: ['sales'] }} data={rows} />
<EChartWidget config={{ chartType: 'bar-horizontal', xField: 'month', yFields: ['sales'] }} data={rows} />
<EChartWidget config={{ chartType: 'bar-grouped', xField: 'month', yFields: ['sales', 'returns'] }} data={rows} />
<EChartWidget config={{ chartType: 'bar-stacked', xField: 'month', yFields: ['sales', 'returns'], variant: 'percentage' }} data={rows} />
<EChartWidget config={{ chartType: 'pie', nameField: 'month', valueField: 'sales' }} data={rows} />
<EChartWidget config={{ chartType: 'doughnut', nameField: 'month', valueField: 'sales', variant: 'center-total' }} data={rows} />
<EChartWidget config={{ chartType: 'funnel', nameField: 'month', valueField: 'sales' }} data={rows} />
<EChartWidget config={{ chartType: 'scatter', xField: 'sales', yFields: ['returns'], nameField: 'month' }} data={rows} />
<EChartWidget config={{ chartType: 'radar', xField: 'month', yFields: ['sales', 'returns'] }} data={rows} />
<EChartWidget config={{ chartType: 'heatmap', xField: 'month', yField: 'region', valueField: 'sales' }} data={rows} />
<EChartWidget config={{ chartType: 'gauge' }} data={{ value: 40, max: 100 }} />
```

### Table and views

Rows need an `id`.

```jsx
<DataTable
  config={{
    title: 'Orders',
    pageSize: 10,
    columns: [
      { key: 'name', label: 'Name', type: 'text', sortable: true, filterable: true },
      { key: 'amount', label: 'Amount', type: 'currency', sortable: true },
    ],
  }}
  data={orders}
  onView={(row) => console.log(row)}
  onEdit={(row) => console.log(row)}
  onDelete={(row) => console.log(row)}
/>
<CardGrid config={{ fields: { title: 'name', subtitle: 'city', badge: 'status' } }} data={orders} />
<ActivityTimeline config={{ fields: { title: 'name', date: 'date' }, order: 'desc' }} data={orders} />
<ListView config={{ fields: { title: 'name', subtitle: 'city' }, variant: 'divided' }} data={orders} />
```

Column types: `text`, `number`, `currency`, `percentage`, `date`, `image`, `avatar`, `badge`, `progress`,
`boolean`, `link`, `actions`. Delete has no confirm step, so the platform must ask first.

### Form

```jsx
<DynamicForm
  config={{
    title: 'Add student',
    layout: 'multi',
    columns: 2,
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true },
      { name: 'year', label: 'Year', type: 'number', min: 1, max: 4 },
    ],
  }}
  data={{ year: 1 }}
  onSubmit={(values) => console.log(values)}
/>
```

Layouts: `single`, `multi`, `modal`, `drawer`. Modal and drawer also need `config.open`; set it to `false`
when `onAction` receives `close`. Input types: `text`, `email`, `tel`, `password`, `number`, `currency`,
`percentage`, `textarea`, `select`, `multi-select`, `radio`, `checkbox`, `toggle`, `date`, `time`, `file`.

### Supporting UI

```jsx
<StatusBadge data={{ status: 'Active' }} />
<AlertBanner config={{ variant: 'warning', dismissible: true }} data={{ title: 'Low stock', message: '5 items' }} />
<Tabs data={[{ id: 'a', label: 'Orders' }, { id: 'b', label: 'Products' }]}>{(id) => <p>Tab {id}</p>}</Tabs>
<LoadingSkeleton config={{ variant: 'table' }} />
<EmptyState config={{ title: 'No orders', actionLabel: 'Refresh' }} />
<ErrorState error="Could not load" onAction={(action) => console.log(action)} />
<SectionContainer config={{ title: 'Overview', variant: 'bordered' }}><p>Content</p></SectionContainer>
```

## Registry format

`{ version, components: [...] }`. Each entry has:

| Key | Meaning |
|---|---|
| `type` | Id such as `kpi.numeric` or `chart.bar`. For charts, `config.chartType` is the part after `chart.` |
| `name`, `category`, `description` | What it is and when to pick it |
| `supportedDataTypes` | Kinds of values it can show |
| `requiredDataFields`, `optionalDataFields` | Data keys it reads (chart names are the defaults) |
| `variants` | Values of `config.variant` (`config.layout` for forms) |
| `defaultSize`, `minSize` | 12-column grid; `height` is in rows of about 80px |
| `configurableProperties`, `exampleConfig` | Config keys and a sample |

To add a component: add a registry entry, a line in `gallery/componentMap.js` and a sample in
`mocks/createMock.js`.

## Known limits

- The whole `echarts` package is imported, so the gallery bundle is over 500 kB.
- `index.js` also exports the gallery and mock data. Remove those lines if the app bundle should not have them.
- Numbers and dates are formatted for `en-IN`; the currency defaults to `INR`.
- Search, sorting, filtering and pagination happen in the browser. There is no server-side paging.
- Rows and tabs need a unique `id`.
- Chart legends show raw field names; there are no custom series labels.
- The trend badge always treats "up" as green, also where lower is better.
- File inputs do not check file size. Modals do not lock background scrolling.
- At 300px wide the alert banner and tabs wrap and can scroll a few pixels in a one-row box.
- There are no automated test files in the repository.
- Not built (optional bonus): map, kanban board, inline editable table, calendar heatmap.
