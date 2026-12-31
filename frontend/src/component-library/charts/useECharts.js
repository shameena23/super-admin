import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';

// Canvas cannot read var(--cl-*), so the values are read from the element.
function readColors(node) {
  const style = getComputedStyle(node);
  const get = (name) => style.getPropertyValue(`--cl-${name}`).trim();
  return {
    text: get('text'),
    muted: get('muted'),
    border: get('border'),
    surface: get('surface-solid'),
    primary: get('primary'),
    success: get('success'),
    warning: get('warning'),
    danger: get('danger'),
    palette: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => get(`chart-${i}`)),
  };
}

/**
 * buildOption(colors) returns an ECharts option. Wrap it in useCallback.
 * onClick(params) is optional and receives ECharts click events.
 * Returns [setNode, chartRef]. Put setNode on the chart element as its ref.
 */
export default function useECharts(buildOption, theme, onClick) {
  const [node, setNode] = useState(null);
  const chartRef = useRef(null);
  const clickRef = useRef(onClick);

  // Keep the latest handler without creating the chart again.
  useEffect(() => {
    clickRef.current = onClick;
  });

  // Create once per element, resize with it, dispose on unmount.
  useEffect(() => {
    if (!node) return undefined;
    const chart = echarts.init(node);
    chartRef.current = chart;
    chart.on('click', (params) => clickRef.current?.(params));
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(node);
    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, [node]);

  // Apply the option again when the data or the theme changes.
  useEffect(() => {
    if (!node || !chartRef.current) return;
    const colors = readColors(node);
    chartRef.current.setOption({ color: colors.palette, ...buildOption(colors) }, true);
  }, [node, buildOption, theme]);

  return [setNode, chartRef];
}
