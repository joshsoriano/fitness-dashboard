'use client';
import { useState } from 'react';
import { user } from '@/config/user';
import { buckets, rangeValue, ranges, type Range } from '@/core/aggregate';
import { formatValue, unitLabel } from '@/core/format';
import { metricOf } from '@/core/metrics';
import { BarChart } from './bar-chart';
import { Big, formatWithUnit, Head, type WidgetProps } from './shared';

/** Any metric over a range you pick. The peak is highlighted. */
export function Bars({ tile, snapshot }: WidgetProps) {
  const [range, setRange] = useState<Range>('5W');
  const metric = metricOf(tile.metric!), series = snapshot.series[tile.metric!] ?? [];
  const bars = buckets(series, metric, range, snapshot.today, user.weekStartsOn);
  const values = bars.map((b) => b.value ?? 0), max = Math.max(...values);
  return (
    <>
      <Head title={metric.label}>
        <div className="tabs" role="group" aria-label="Time range">
          {ranges.map((r) => <button key={r} aria-pressed={r === range} onClick={() => setRange(r)}>{r}</button>)}
        </div>
      </Head>
      <div className="bars-body">
        <div className="bars-total">
          <span>{metric.agg === 'sum' ? 'Total' : 'Average'} / {range}</span>
          <strong><Big value={formatValue(rangeValue(series, metric, range, snapshot.today, user.weekStartsOn), metric, user.units, true)} /><small>{unitLabel(metric, user.units)}</small></strong>
        </div>
        <BarChart key={range} bars={bars} format={formatWithUnit(metric)} highlight={max > 0 ? values.indexOf(max) : -1} labeled />
      </div>
    </>
  );
}
