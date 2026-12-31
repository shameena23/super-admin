// The 8 KPI types, built from 4 shared layouts.
import StatCard from './StatCard.jsx';
import TrendCard from './TrendCard.jsx';
import MeterCard from './MeterCard.jsx';
import AlertCard from './AlertCard.jsx';

export function NumericCard(props) {
  return <StatCard {...props} name="kpi-numeric" />;
}

export function CurrencyCard(props) {
  return <StatCard {...props} name="kpi-currency" formatDefaults={{ currency: 'INR' }} />;
}

export function PercentageCard(props) {
  return <StatCard {...props} name="kpi-percentage" formatDefaults={{ suffix: '%' }} />;
}

export function ComparisonCard(props) {
  return <StatCard {...props} name="kpi-comparison" comparison />;
}

export function SparklineCard(props) {
  return <TrendCard {...props} />;
}

export function ProgressCard(props) {
  return <MeterCard {...props} kind="progress" />;
}

export function GaugeCard(props) {
  return <MeterCard {...props} kind="gauge" />;
}

export { AlertCard };
