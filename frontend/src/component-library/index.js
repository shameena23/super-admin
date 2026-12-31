// Single export point of the component library.

// Supporting UI
export { default as StatusBadge } from './ui/StatusBadge.jsx';
export { default as AlertBanner } from './ui/AlertBanner.jsx';
export { default as Tabs } from './ui/Tabs.jsx';
export { default as LoadingSkeleton } from './ui/LoadingSkeleton.jsx';
export { default as EmptyState } from './ui/EmptyState.jsx';
export { default as ErrorState } from './ui/ErrorState.jsx';
export { default as SectionContainer } from './ui/SectionContainer.jsx';

// KPI cards
export {
  NumericCard,
  CurrencyCard,
  PercentageCard,
  ComparisonCard,
  SparklineCard,
  ProgressCard,
  GaugeCard,
  AlertCard,
} from './kpi/cards.jsx';

// Charts
export { default as EChartWidget } from './charts/EChartWidget.jsx';
// The task brief calls this widget ChartWidget, so both names work.
export { default as ChartWidget } from './charts/EChartWidget.jsx';
export { CHART_TYPES } from './charts/builders.js';
export { default as useECharts } from './charts/useECharts.js';

// Data views
export { default as DataTable } from './data-views/DataTable.jsx';
export { default as CardGrid } from './data-views/CardGrid.jsx';
export { default as ActivityTimeline } from './data-views/ActivityTimeline.jsx';
export { default as ListView } from './data-views/ListView.jsx';

// Forms
export { default as DynamicForm } from './forms/DynamicForm.jsx';

// Gallery and mock data
export { default as ComponentGallery } from './gallery/ComponentGallery.jsx';
export { COMPONENTS } from './gallery/componentMap.js';
export { MOCKS } from './mocks/index.js';
