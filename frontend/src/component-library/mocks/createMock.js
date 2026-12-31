// Turns one domain's made-up data into { config, data } for every registry type.

// A small inline picture, so the gallery needs no network or image files.
const picture = (text, hue) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="hsl(${hue},55%,40%)"/><text x="48" y="62" font-size="40" text-anchor="middle" fill="white">${text}</text></svg>`,
  )}`;

export function createMock(spec) {
  const { kpi, series, shares, funnel, scatter, radar, heatmap, seats, table, ui } = spec;

  const rows = table.rows.map((values, i) => ({
    id: i + 1,
    ...Object.fromEntries(table.keys.map((key, k) => [key, values[k]])),
    photo: picture(spec.icon, (i * 47) % 360),
  }));

  const card = ({ value, previousValue, target, max, trend, ...config }) => ({
    config,
    data: { value, previousValue, target, max, trend },
  });
  const chart = (title, config, data) => ({ config: { title, ...config }, data });
  const bySeries = (title, count, extra) =>
    chart(title, { xField: series.xField, yFields: series.yFields.slice(0, count), ...extra }, series.rows);
  const byShare = (source) =>
    chart(source.title, { nameField: source.nameField, valueField: source.valueField }, source.rows);
  const view = (title) => ({ config: { title, fields: table.viewFields }, data: rows.slice(0, 8) });

  const samples = {
    'kpi.numeric': card(kpi.numeric),
    'kpi.currency': card(kpi.currency),
    'kpi.percentage': card(kpi.percentage),
    'kpi.comparison': card(kpi.comparison),
    'kpi.sparkline': card(kpi.sparkline),
    'kpi.progress': card(kpi.progress),
    'kpi.gauge': card(kpi.gauge),
    'kpi.alert': card(kpi.alert),

    'chart.line': bySeries(series.title, 1),
    'chart.area': bySeries(series.title, 2),
    'chart.bar': bySeries(series.title, 1),
    'chart.bar-horizontal': chart(shares.title, { xField: shares.nameField, yFields: [shares.valueField] }, shares.rows),
    'chart.bar-grouped': bySeries(series.title, 2),
    'chart.bar-stacked': bySeries(series.title, 3),
    'chart.pie': byShare(shares),
    'chart.doughnut': byShare(shares),
    'chart.funnel': byShare(funnel),
    'chart.scatter': chart(
      scatter.title,
      { xField: scatter.xField, yFields: [scatter.yField], nameField: scatter.nameField },
      scatter.rows.map(([name, x, y]) => ({ [scatter.nameField]: name, [scatter.xField]: x, [scatter.yField]: y })),
    ),
    'chart.radar': chart(
      radar.title,
      { xField: 'measure', yFields: radar.items, max: 10 },
      radar.rows.map(([measure, a, b]) => ({ measure, [radar.items[0]]: a, [radar.items[1]]: b })),
    ),
    'chart.heatmap': chart(
      heatmap.title,
      { xField: 'x', yField: 'y', valueField: 'value' },
      heatmap.y.flatMap((y, row) => heatmap.x.map((x, col) => ({ x, y, value: heatmap.values[row][col] }))),
    ),
    'chart.gauge': chart(seats.title, {}, { value: seats.value, max: seats.max }),

    'table.standard': {
      config: { title: table.title, columns: table.columns, pageSize: 5, rowActions: ['view', 'edit', 'delete'] },
      data: rows,
    },
    'view.card-grid': view(table.title),
    'view.timeline': view(`${table.title} timeline`),
    'view.list': view(table.title),

    'form.dynamic': { config: { columns: 2, submitLabel: 'Save', ...spec.form }, data: undefined },

    'ui.status-badge': { config: {}, data: { status: ui.status } },
    'ui.alert-banner': { config: { ...ui.banner, dismissible: true }, data: undefined },
    'ui.tabs': {
      config: {},
      data: ui.tabs.map((label, i) => ({ id: `tab-${i}`, label, badge: i === 0 ? rows.length : undefined })),
    },
    'ui.loading-skeleton': { config: { lines: 4 }, data: undefined },
    'ui.empty-state': {
      config: { title: ui.emptyTitle, message: 'New entries will appear here.', icon: spec.icon, actionLabel: 'Refresh' },
      data: undefined,
    },
    'ui.error-state': { config: { title: ui.errorTitle, message: 'Please try again.' }, data: undefined },
    'ui.section-container': {
      config: { title: ui.sectionTitle, subtitle: 'Sample content', variant: 'bordered' },
      data: rows.slice(0, 3),
    },
  };

  return { id: spec.id, label: spec.label, samples };
}
