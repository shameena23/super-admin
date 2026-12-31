// Pure option builders, one per chartType. No React and no DOM here.
//
// builder(data, config) returns:
//   null                          when there is nothing to draw (empty state)
//   { option(colors), pick(p) }   option: the ECharts option, pick: click event -> payload
import { formatNumber, formatPercent, toNumber } from '../kpi/format.js';

const DEFAULTS = {
  pie: { nameField: 'name', valueField: 'value' },
  scatter: { xField: 'x', yFields: ['y'], nameField: 'name' },
  heatmap: { xField: 'x', yField: 'y', valueField: 'value' },
  series: { xField: 'label', yFields: ['value'] },
};

/** The row fields a chart reads, after applying defaults. */
export function getFields(config = {}) {
  const type = config.chartType;
  const base = ['pie', 'doughnut', 'funnel'].includes(type)
    ? DEFAULTS.pie
    : DEFAULTS[type] ?? DEFAULTS.series;
  const yFields = Array.isArray(config.yFields) && config.yFields.length ? config.yFields : base.yFields;
  return {
    xField: config.xField || base.xField,
    yFields,
    yField: config.yField || base.yField,
    nameField: config.nameField || base.nameField,
    valueField: config.valueField || base.valueField,
  };
}

const rowsOf = (data) => (Array.isArray(data) ? data.filter((r) => r && typeof r === 'object') : []);
const present = (v) => v !== undefined && v !== null && v !== '';
const number = (v) => (toNumber(v) === null ? '—' : formatNumber(toNumber(v)));

// Shared look. richText tooltips are drawn as text, so API data is never treated as HTML.
function base(colors, tooltip) {
  return {
    textStyle: { color: colors.text, fontFamily: 'Inter, system-ui, sans-serif' },
    tooltip: {
      renderMode: 'richText',
      confine: true,
      backgroundColor: colors.surface,
      borderColor: colors.border,
      textStyle: { color: colors.text },
      ...tooltip,
    },
  };
}

const legend = (colors, show) => ({
  show,
  type: 'scroll',
  bottom: 0,
  textStyle: { color: colors.muted },
  pageTextStyle: { color: colors.muted },
  pageIconColor: colors.text,
});

const categoryAxis = (colors, categories, extra) => ({
  type: 'category',
  data: categories,
  axisLabel: { color: colors.muted, hideOverlap: true },
  axisLine: { lineStyle: { color: colors.border } },
  axisTick: { show: false },
  ...extra,
});

const valueAxis = (colors, extra) => {
  const { axisLabel, ...rest } = extra ?? {};
  return {
    type: 'value',
    axisLabel: { color: colors.muted, formatter: (v) => formatNumber(v), ...axisLabel },
    splitLine: { lineStyle: { color: colors.border } },
    ...rest,
  };
};

// Line, area and all four bar charts.
function cartesian(data, config) {
  const type = config.chartType;
  const { xField, yFields } = getFields(config);
  const rows = rowsOf(data).filter((r) => present(r[xField]));
  const fields = yFields.filter((f) => rows.some((r) => toNumber(r[f]) !== null));
  if (!rows.length || !fields.length) return null;

  const variant = config.variant;
  const isBar = type.startsWith('bar');
  const horizontal = type === 'bar-horizontal';
  const percentage = type === 'bar-stacked' && variant === 'percentage';
  const stacked = type === 'bar-stacked' || (type === 'area' && variant === 'stacked');
  const totals = rows.map((r) => fields.reduce((sum, f) => sum + Math.abs(toNumber(r[f]) ?? 0), 0));
  const radius = horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0];

  const series = fields.map((field) => ({
    name: field,
    type: isBar ? 'bar' : 'line',
    stack: stacked ? 'total' : undefined,
    smooth: variant === 'smooth',
    areaStyle: type === 'area' ? { opacity: 0.25 } : undefined,
    itemStyle: variant === 'rounded' ? { borderRadius: radius } : undefined,
    barMaxWidth: 48,
    data: rows.map((r, i) => {
      const value = toNumber(r[field]);
      if (value === null) return null;
      if (!percentage) return value;
      return totals[i] ? (value / totals[i]) * 100 : 0;
    }),
  }));

  return {
    option(colors) {
      const category = categoryAxis(colors, rows.map((r) => String(r[xField])), {
        boundaryGap: isBar,
        inverse: horizontal, // first row at the top
      });
      const value = valueAxis(colors, percentage ? { max: 100, axisLabel: { formatter: '{value}%' } } : {});
      return {
        ...base(colors, {
          trigger: 'axis',
          axisPointer: { type: isBar ? 'shadow' : 'line' },
          valueFormatter: (v) =>
            (percentage && toNumber(v) !== null ? `${formatPercent(toNumber(v))}%` : number(v)),
        }),
        legend: legend(colors, fields.length > 1),
        grid: { left: 8, right: 16, top: 16, bottom: fields.length > 1 ? 56 : 8 },
        xAxis: horizontal ? value : category,
        yAxis: horizontal ? category : value,
        series,
      };
    },
    pick(p) {
      const row = rows[p.dataIndex];
      return { name: p.name, seriesName: p.seriesName, value: toNumber(row?.[p.seriesName]), row };
    },
  };
}

// Pie, doughnut and funnel.
function shares(data, config) {
  const type = config.chartType;
  const { nameField, valueField } = getFields(config);
  const rows = rowsOf(data).filter((r) => present(r[nameField]) && toNumber(r[valueField]) >= 0
    && toNumber(r[valueField]) !== null);
  const total = rows.reduce((sum, r) => sum + toNumber(r[valueField]), 0);
  if (!rows.length || total <= 0) return null;

  const items = rows.map((r) => ({ name: String(r[nameField]), value: toNumber(r[valueField]) }));
  const variant = config.variant;

  return {
    option(colors) {
      const label = { color: colors.text, textBorderWidth: 0 };
      let series;
      if (type === 'funnel') {
        series = {
          type: 'funnel',
          sort: variant === 'ascending' ? 'ascending' : 'descending',
          left: '5%',
          width: '60%',
          top: 8,
          bottom: 32,
          gap: 2,
          label: { ...label, position: 'right', formatter: '{b}' },
          itemStyle: { borderWidth: 0 },
          data: items,
        };
      } else {
        const doughnut = type === 'doughnut';
        const outside = variant === 'outside-labels';
        series = {
          type: 'pie',
          radius: doughnut ? ['45%', '68%'] : outside ? '58%' : '70%',
          center: ['50%', '45%'],
          label: outside ? { ...label, formatter: '{b}: {d}%' } : { show: false },
          labelLine: { show: outside },
          data: items,
        };
      }
      const centerTotal = type === 'doughnut' && variant === 'center-total';
      return {
        ...base(colors, {
          trigger: 'item',
          formatter: (p) => `${p.name}: ${formatNumber(p.value)} (${formatPercent((p.value / total) * 100)}%)`,
        }),
        legend: legend(colors, true),
        title: centerTotal
          ? {
              text: formatNumber(total),
              subtext: 'Total',
              left: 'center',
              top: '37%',
              textStyle: { color: colors.text, fontSize: 20 },
              subtextStyle: { color: colors.muted },
            }
          : undefined,
        series: [series],
      };
    },
    pick(p) {
      return { name: p.name, value: p.value, row: rows[p.dataIndex] };
    },
  };
}

function scatter(data, config) {
  const { xField, yFields, nameField } = getFields(config);
  const yField = yFields[0];
  const rows = rowsOf(data).filter((r) => toNumber(r[xField]) !== null && toNumber(r[yField]) !== null);
  if (!rows.length) return null;
  const points = rows.map((r) => ({
    name: present(r[nameField]) ? String(r[nameField]) : '',
    value: [toNumber(r[xField]), toNumber(r[yField])],
  }));

  return {
    option(colors) {
      const axis = (name, gap) => valueAxis(colors, {
        name, nameLocation: 'middle', nameGap: gap, nameTextStyle: { color: colors.muted }, scale: true,
      });
      return {
        ...base(colors, {
          trigger: 'item',
          formatter: (p) => [p.name, `${xField}: ${formatNumber(p.value[0])}`, `${yField}: ${formatNumber(p.value[1])}`]
            .filter(Boolean).join('\n'),
        }),
        grid: { left: 24, right: 16, top: 16, bottom: 24 },
        xAxis: axis(xField, 28),
        yAxis: axis(yField, 40),
        series: [{ type: 'scatter', symbolSize: 12, data: points }],
      };
    },
    pick(p) {
      return { name: p.name, value: p.value, row: rows[p.dataIndex] };
    },
  };
}

// Each row is one measure, each yField is one item being compared.
function radar(data, config) {
  const { xField, yFields } = getFields(config);
  const rows = rowsOf(data).filter((r) => present(r[xField]));
  const fields = yFields.filter((f) => rows.some((r) => toNumber(r[f]) !== null));
  if (rows.length < 3 || !fields.length) return null;
  const largest = Math.max(...rows.flatMap((r) => fields.map((f) => toNumber(r[f]) ?? 0)));
  const max = toNumber(config.max) ?? (largest > 0 ? largest : 1);

  return {
    option(colors) {
      return {
        ...base(colors, { trigger: 'item' }),
        legend: legend(colors, fields.length > 1),
        radar: {
          shape: config.variant === 'circle' ? 'circle' : 'polygon',
          center: ['50%', '47%'],
          radius: '62%',
          indicator: rows.map((r) => ({ name: String(r[xField]), max, min: 0 })),
          axisName: { color: colors.muted },
          splitLine: { lineStyle: { color: colors.border } },
          axisLine: { lineStyle: { color: colors.border } },
          splitArea: { show: false },
        },
        series: [{
          type: 'radar',
          data: fields.map((f) => ({
            name: f,
            value: rows.map((r) => toNumber(r[f]) ?? 0),
            areaStyle: { opacity: 0.15 },
          })),
        }],
      };
    },
    pick(p) {
      return { name: p.name, seriesName: p.name, value: p.value, row: null };
    },
  };
}

function heatmap(data, config) {
  const { xField, yField, valueField } = getFields(config);
  const rows = rowsOf(data).filter((r) => present(r[xField]) && present(r[yField])
    && toNumber(r[valueField]) !== null);
  if (!rows.length) return null;

  const xs = [...new Set(rows.map((r) => String(r[xField])))];
  const ys = [...new Set(rows.map((r) => String(r[yField])))];
  const cells = rows.map((r) => [xs.indexOf(String(r[xField])), ys.indexOf(String(r[yField])), toNumber(r[valueField])]);
  const values = cells.map((c) => c[2]);
  const min = Math.min(0, ...values);
  const max = Math.max(...values);

  return {
    option(colors) {
      return {
        ...base(colors, {
          trigger: 'item',
          formatter: (p) => `${ys[p.value[1]]}, ${xs[p.value[0]]}: ${formatNumber(p.value[2])}`,
        }),
        grid: { left: 8, right: 16, top: 8, bottom: 64 },
        xAxis: categoryAxis(colors, xs),
        yAxis: categoryAxis(colors, ys, { inverse: true }),
        visualMap: {
          min,
          max: max > min ? max : min + 1,
          calculable: false,
          text: [formatNumber(max), formatNumber(min)],
          orient: 'horizontal',
          left: 'center',
          bottom: 0,
          textStyle: { color: colors.muted },
          inRange: { color: [colors.surface, colors.primary] },
        },
        series: [{
          type: 'heatmap',
          data: cells,
          label: {
            show: cells.length <= 60,
            color: colors.text,
            textBorderColor: colors.surface,
            textBorderWidth: 3,
          },
          itemStyle: { borderColor: colors.border, borderWidth: 1 },
        }],
      };
    },
    pick(p) {
      return { name: `${ys[p.value[1]]}, ${xs[p.value[0]]}`, value: p.value[2], row: rows[p.dataIndex] };
    },
  };
}

function gauge(data, config) {
  const value = toNumber(data?.value);
  const max = toNumber(data?.max ?? config.max) ?? 100;
  if (value === null || max <= 0) return null;
  const progress = config.variant === 'progress';

  return {
    option(colors) {
      return {
        ...base(colors, { trigger: 'item', formatter: () => `${formatNumber(value)} of ${formatNumber(max)}` }),
        series: [{
          type: 'gauge',
          min: 0,
          max,
          radius: '90%',
          splitNumber: 4,
          center: ['50%', '55%'],
          progress: { show: progress, width: 14, itemStyle: { color: colors.primary } },
          axisLine: { lineStyle: { width: 14, color: [[1, colors.border]] } },
          pointer: { show: !progress, itemStyle: { color: colors.primary } },
          anchor: { show: false },
          axisTick: { show: false },
          splitLine: { show: false },
          axisLabel: { color: colors.muted, distance: 22, formatter: (v) => formatNumber(Math.round(v)) },
          detail: {
            offsetCenter: [0, progress ? 0 : '72%'],
            color: colors.text,
            fontSize: 22,
            fontWeight: 700,
            formatter: () => formatNumber(value),
          },
          // The arc stops at the ends; the text still shows the real value.
          data: [{ value: Math.min(max, Math.max(0, value)) }],
        }],
      };
    },
    pick() {
      return { value, max, row: data };
    },
  };
}

export const BUILDERS = {
  line: cartesian,
  area: cartesian,
  bar: cartesian,
  'bar-horizontal': cartesian,
  'bar-grouped': cartesian,
  'bar-stacked': cartesian,
  pie: shares,
  doughnut: shares,
  scatter,
  funnel: shares,
  radar,
  heatmap,
  gauge,
};

export const CHART_TYPES = Object.keys(BUILDERS);
