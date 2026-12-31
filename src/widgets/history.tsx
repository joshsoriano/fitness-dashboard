import { user } from '@/config/user';
import { buckets, rangeValue } from '@/core/aggregate';
import { formatDay } from '@/core/dates';
import { formatValue, unitLabel } from '@/core/format';
import { metricOf, type Metric } from '@/core/metrics';
import { BarChart } from './bar-chart';
import { formatWithUnit, Head, type WidgetProps } from './shared';

/** Distances read as "Miles this week"; everything else uses its label. */
const subject = (metric: Metric) => (metric.unit !== 'km' ? metric.label : user.units === 'imperial' ? 'Miles' : 'Kilometers');

/** This week's total with the weeks before it. */
export function Weekly({ tile, snapshot }: WidgetProps) {
  const metric = metricOf(tile.metric!), format = formatWithUnit(metric);
  const bars = buckets(snapshot.series[tile.metric!] ?? [], metric, '8W', snapshot.today, user.weekStartsOn);
  const last = bars.at(-2)!.value;
  return (
    <>
      <Head title={`${subject(metric)} this week`}><span className="muted">{last === null ? 'No data last week' : `Last week ${format(last)}`}</span></Head>
      <div className="bars-body">
        <div className="bars-total">
          <strong>{formatValue(bars.at(-1)!.value, metric, user.units, true)}<small>{unitLabel(metric, user.units)}</small></strong>
        </div>
        <BarChart bars={bars} format={format} highlight={bars.length - 1} />
      </div>
    </>
  );
}

/** This year's total, broken down by month. */
export function Yearly({ tile, snapshot }: WidgetProps) {
  const metric = metricOf(tile.metric!), format = formatWithUnit(metric);
  const series = snapshot.series[tile.metric!] ?? [];
  const bars = buckets(series, metric, 'YTD', snapshot.today, user.weekStartsOn);
  const best = bars.reduce((a, b) => ((b.value ?? 0) > (a.value ?? 0) ? b : a));
  return (
    <>
      <Head title={`${subject(metric)} this year`}><span className="muted">{best.value ? `Best ${formatDay(best.start, { month: 'short' })}, ${format(best.value)}` : 'No data yet'}</span></Head>
      <div className="bars-body">
        <div className="bars-total">
          <strong>{formatValue(rangeValue(series, metric, 'YTD', snapshot.today, user.weekStartsOn), metric, user.units, true)}<small>{unitLabel(metric, user.units)}</small></strong>
        </div>
        <BarChart bars={bars} format={format} highlight={Number(snapshot.today.slice(5, 7)) - 1} />
      </div>
    </>
  );
}
