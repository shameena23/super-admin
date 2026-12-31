// Registry type -> React component. The only place the gallery learns about components.
import { createElement } from 'react';
import * as kpi from '../kpi/cards.jsx';
import EChartWidget from '../charts/EChartWidget.jsx';
import { CHART_TYPES } from '../charts/builders.js';
import DataTable from '../data-views/DataTable.jsx';
import CardGrid from '../data-views/CardGrid.jsx';
import ActivityTimeline from '../data-views/ActivityTimeline.jsx';
import ListView from '../data-views/ListView.jsx';
import DynamicForm from '../forms/DynamicForm.jsx';
import StatusBadge from '../ui/StatusBadge.jsx';
import AlertBanner from '../ui/AlertBanner.jsx';
import Tabs from '../ui/Tabs.jsx';
import LoadingSkeleton from '../ui/LoadingSkeleton.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import SectionContainer from '../ui/SectionContainer.jsx';

// SectionContainer draws its children, so the sample rows are turned into a short list.
function SectionDemo({ data, ...props }) {
  const children = Array.isArray(data) && data.length
    ? data.filter(Boolean).map((row, i) => createElement('p', { key: row.id ?? i }, row.name))
    : null;
  return createElement(SectionContainer, props, children);
}

export const COMPONENTS = {
  'kpi.numeric': kpi.NumericCard,
  'kpi.currency': kpi.CurrencyCard,
  'kpi.percentage': kpi.PercentageCard,
  'kpi.comparison': kpi.ComparisonCard,
  'kpi.sparkline': kpi.SparklineCard,
  'kpi.progress': kpi.ProgressCard,
  'kpi.gauge': kpi.GaugeCard,
  'kpi.alert': kpi.AlertCard,
  ...Object.fromEntries(CHART_TYPES.map((type) => [`chart.${type}`, EChartWidget])),
  'table.standard': DataTable,
  'view.card-grid': CardGrid,
  'view.timeline': ActivityTimeline,
  'view.list': ListView,
  'form.dynamic': DynamicForm,
  'ui.status-badge': StatusBadge,
  'ui.alert-banner': AlertBanner,
  'ui.tabs': Tabs,
  'ui.loading-skeleton': LoadingSkeleton,
  'ui.empty-state': EmptyState,
  'ui.error-state': ErrorState,
  'ui.section-container': SectionDemo,
};
