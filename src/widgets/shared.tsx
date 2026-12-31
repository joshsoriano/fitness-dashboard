import { Fragment, type ReactNode } from 'react';
import { user } from '@/config/user';
import { difference, fourWeekAverage, headline } from '@/core/aggregate';
import { addDays, formatDay } from '@/core/dates';
import { formatValue, unitLabel } from '@/core/format';
import { metricOf, metrics, type Metric, type MetricId } from '@/core/metrics';
import type { Point, Snapshot, Tile } from '@/core/types';

export interface WidgetProps { tile: Tile; snapshot: Snapshot; moduleCount: string; onCustomize: () => void }

export const goalOf = (id: MetricId): number | undefined => user.goals[id] ?? metricOf(id).goal ?? metricOf(id).outOf;

export const formatWithUnit = (metric: Metric) => (value: number | null) =>
  value === null ? 'No data' : `${formatValue(value, metric, user.units)} ${unitLabel(metric, user.units)}`.trim();

export interface MetricView {
  metric: Metric; series: Point[]; title: string; value: string; unit: string;
  goal: string | null; ratio: number | null; average: string; stale: string | null;
  /** Change over 28 days, for numbers with no goal or unit to give them context. */
  drift: string | null;
  /** The source's own word for this value, such as "Normal". */
  label: string | null;
  /** The label, and any related value for the same day such as last night's sleep score. */
  corner: string | null;
}

/** Everything a number widget shows for one metric, already formatted. */
export function viewMetric(id: MetricId, snapshot: Snapshot): MetricView {
  const metric = metricOf(id), series = snapshot.series[id] ?? [], goal = goalOf(id);
  const { value, date } = headline(series, metric, snapshot.today, user.weekStartsOn);
  const old = date !== null && date < (metric.nightly ? snapshot.today : addDays(snapshot.today, -1));
  const other = metric.beside && snapshot.series[metric.beside.id as MetricId]?.find((p) => p.date === date);
  // A label belongs to one day, so it is dropped when the value shown is from another.
  const word = snapshot.labels[id];
  const label = word && (word.date === date || (metric.period === 'week' && word.date >= addDays(snapshot.today, -1))) ? word.text : null;
  const moved = metric.period === 'day' ? difference(series, 28) : null;
  return {
    metric, series,
    title: metric.title ?? (metric.period === 'week' ? `${metric.label} / wk` : metric.label),
    value: formatValue(value, metric, user.units, true),
    unit: unitLabel(metric, user.units),
    goal: goal === undefined ? null : formatValue(goal, { ...metric, decimals: Number.isInteger(goal) && metric.unit !== 'km' ? 0 : metric.unit === 'km' ? 0 : 1 }, user.units, true),
    ratio: goal === undefined || value === null ? null : value / goal,
    average: formatValue(fourWeekAverage(series, metric, snapshot.today, user.weekStartsOn), metric, user.units, true),
    stale: value === null ? 'No data yet' : old ? formatDay(date) : null,
    drift: moved === null ? null : `${moved < 0 ? '-' : '+'}${formatValue(Math.abs(moved), metric, user.units)} in 28d`,
    label,
    corner: [other && `${metric.beside!.label} ${formatValue(other.value, metricOf(metric.beside!.id as MetricId), user.units)}`, label].filter(Boolean).join(', ') || null,
  };
}

export const categoryColor = (id?: MetricId) => (id ? `var(--${metrics[id].category})` : 'var(--accent)');

export function Head({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="head"><h3>{title}</h3>{children}</header>;
}

/** A large value. The h and m in durations are set small, like units. */
export function Big({ value }: { value: string }) {
  if (!/^\d+[hm]\b/.test(value)) return value;
  return value.split(' ').map((part, i) => <Fragment key={part}>{i > 0 && ' '}{part.slice(0, -1)}<small className="unit">{part.slice(-1)}</small></Fragment>);
}

/** The big number with its goal or unit set small on the right. */
export function Figure({ view }: { view: MetricView }) {
  return (
    <div className="figure">
      <strong><Big value={view.value} /></strong>
      <span>{view.stale ?? (view.goal ? `/ ${view.goal} ${view.unit}`.trim() : view.unit || view.drift)}</span>
    </div>
  );
}

export const Arrow = () => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" aria-hidden="true"><path d="M3 13 13 3M5 3h8v8" /></svg>
);
