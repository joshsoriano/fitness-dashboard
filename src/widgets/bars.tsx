'use client';
import { useState } from 'react';
import { user } from '@/config/user';
import { buckets, rangeValue, ranges, type Range } from '@/core/aggregate';
import { formatValue, unitLabel } from '@/core/format';
import { metricOf } from '@/core/metrics';
import { Head, type WidgetProps } from './shared';

/** A metric over time. The peak is labeled until another bar is hovered or focused. */
export function Bars({ tile, snapshot }: WidgetProps) {
  const [range, setRange] = useState<Range>('5W');
  const [active, setActive] = useState<number | null>(null);
  const id = tile.metric!, metric = metricOf(id), series = snapshot.series[id] ?? [];
  const bars = buckets(series, metric, range, snapshot.today, user.weekStartsOn);
  const max = Math.max(0, ...bars.map((b) => b.value ?? 0));
  const peak = bars.findIndex((b) => b.value === max && max > 0);
  const shown = active ?? peak;
  const unit = unitLabel(metric, user.units);
  const text = (value: number | null) => (value === null ? 'No data' : `${formatValue(value, metric, user.units)} ${unit}`.trim());

  return (
    <>
      <Head title={metric.label}>
        <div className="tabs" role="group" aria-label="Time range">
          {ranges.map((r) => <button key={r} aria-pressed={r === range} onClick={() => { setRange(r); setActive(null); }}>{r}</button>)}
        </div>
      </Head>
      <div className="bars-body">
        <div className="bars-total">
          <span>{metric.agg === 'sum' ? 'Total' : 'Average'} / {range}</span>
          <strong>{formatValue(rangeValue(series, metric, range, snapshot.today, user.weekStartsOn), metric, user.units, true)}<small>{unit}</small></strong>
        </div>
        <ul className="bars" onPointerLeave={() => setActive(null)}>
          {bars.map((bar, i) => {
            const height = max ? ((bar.value ?? 0) / max) * 100 : 0;
            return (
              <li key={bar.start} tabIndex={0} aria-label={`${bar.label}: ${text(bar.value)}`} data-on={i === shown || undefined}
                onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <div className="bar-plot">
                  {i === shown && (
                    <p data-side={i > bars.length / 2 ? 'end' : 'start'}><b>{text(bar.value)}</b><span>{bar.label}</span></p>
                  )}
                  <i style={{ height: `${height}%` }} />
                </div>
                <small>{bar.tick}</small>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
