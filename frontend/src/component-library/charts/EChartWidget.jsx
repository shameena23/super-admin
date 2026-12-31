import { useCallback, useId, useMemo } from 'react';
import Root from '../ui/Root.jsx';
import LoadingSkeleton from '../ui/LoadingSkeleton.jsx';
import ErrorState from '../ui/ErrorState.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import useECharts from './useECharts.js';
import { BUILDERS, getFields } from './builders.js';
import './charts.css';

function missingMessage(config) {
  const { chartType, xField, yFields, yField, nameField, valueField } = getFields({ ...config });
  const type = config.chartType ?? chartType;
  if (type === 'gauge') return 'Expected data: { value, max }';
  if (['pie', 'doughnut', 'funnel'].includes(type)) return `Expected fields: ${nameField}, ${valueField}`;
  if (type === 'heatmap') return `Expected fields: ${xField}, ${yField}, ${valueField}`;
  const fields = `Expected fields: ${xField}, ${yFields.join(', ')}`;
  return type === 'radar' ? `${fields} (at least 3 rows)` : fields;
}

// One widget for every chart type. config.chartType picks the builder.
export default function EChartWidget({ config = {}, data, loading, error, onAction, theme }) {
  const titleId = useId();
  const type = config.chartType;
  const known = Object.hasOwn(BUILDERS, type);

  // Rebuild only when the content changes, not on every parent render.
  const key = JSON.stringify({ config, data });
  const model = useMemo(
    () => (known ? BUILDERS[type](data, config) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  const buildOption = useCallback((colors) => (model ? model.option(colors) : {}), [model]);
  const onClick = (params) => {
    if (!model) return;
    onAction?.({
      type: 'pointClick',
      payload: { chartType: type, dataIndex: params.dataIndex, ...model.pick(params) },
    });
  };
  const [chartNode] = useECharts(buildOption, theme, onClick);

  let body;
  if (loading) {
    body = <LoadingSkeleton theme={theme} config={{ variant: 'chart' }} />;
  } else if (error) {
    body = <ErrorState theme={theme} error={error} onAction={onAction} />;
  } else if (!known) {
    body = (
      <ErrorState
        theme={theme}
        onAction={undefined}
        config={{ title: 'Unknown chart type', message: `chartType "${type ?? ''}" is not supported.` }}
      />
    );
  } else if (!model) {
    body = <EmptyState theme={theme} config={{ title: 'No data to chart', message: missingMessage(config), icon: '📉' }} />;
  } else {
    body = (
      <div
        ref={chartNode}
        className="cl-chart__canvas"
        role="img"
        aria-labelledby={config.title ? titleId : undefined}
        aria-label={config.title ? undefined : `${type} chart`}
      />
    );
  }

  return (
    <Root name="chart" theme={theme} className={`cl-chart--${type}`}>
      {config.title && <h4 id={titleId} className="cl-chart__title">{config.title}</h4>}
      {body}
    </Root>
  );
}
