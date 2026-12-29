import { addDays, addMonths, formatDay, startOfMonth, startOfWeek } from './dates';
import type { Metric } from './metrics';
import type { Day, Point } from './types';

export const ranges = ['7D', '5W', '6M', '12M'] as const;
export type Range = (typeof ranges)[number];
export interface Bucket { start: Day; tick: string; label: string; value: number | null }

const between = (series: Point[], from: Day, to: Day) => series.filter((p) => p.date >= from && p.date <= to);

/** Combines points the way the metric says to. Null means there is no data, which is not the same as zero. */
export function combine(points: Point[], agg: Metric['agg']): number | null {
  if (!points.length) return null;
  const sum = points.reduce((total, p) => total + p.value, 0);
  return agg === 'sum' ? sum : sum / points.length;
}

/** The headline number: the latest day, or this week so far. */
export function headline(series: Point[], metric: Metric, today: Day, weekStartsOn: 0 | 1): { value: number | null; date: Day | null } {
  if (metric.period === 'week') return { value: combine(between(series, startOfWeek(today, weekStartsOn), today), metric.agg), date: today };
  const last = series.at(-1);
  return { value: last?.value ?? null, date: last?.date ?? null };
}

/** Average of one period over the four complete weeks before this one. */
export function fourWeekAverage(series: Point[], metric: Metric, today: Day, weekStartsOn: 0 | 1): number | null {
  const week = startOfWeek(today, weekStartsOn);
  const points = between(series, addDays(week, -28), addDays(week, -1));
  const value = combine(points, metric.period === 'week' ? metric.agg : 'avg');
  return value !== null && metric.period === 'week' && metric.agg === 'sum' ? value / 4 : value;
}

export function buckets(series: Point[], metric: Metric, range: Range, today: Day, weekStartsOn: 0 | 1): Bucket[] {
  const make = (start: Day, end: Day, tick: string, label: string): Bucket => ({ start, tick, label, value: combine(between(series, start, end), metric.agg) });
  if (range === '7D') {
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6);
      return make(day, day, formatDay(day, { weekday: 'narrow' }), formatDay(day, { weekday: 'short', month: 'short', day: 'numeric' }));
    });
  }
  if (range === '5W') {
    const week = startOfWeek(today, weekStartsOn);
    return Array.from({ length: 5 }, (_, i) => {
      const start = addDays(week, (i - 4) * 7);
      return make(start, addDays(start, 6), formatDay(start, { month: 'numeric', day: 'numeric' }), `Week of ${formatDay(start)}`);
    });
  }
  const count = range === '6M' ? 6 : 12;
  const month = startOfMonth(today);
  return Array.from({ length: count }, (_, i) => {
    const start = addMonths(month, i - count + 1);
    return make(start, addDays(addMonths(start, 1), -1), formatDay(start, { month: 'narrow' }), formatDay(start, { month: 'short', year: 'numeric' }));
  });
}

/** Total or average across everything the buckets cover. */
export function rangeValue(series: Point[], metric: Metric, range: Range, today: Day, weekStartsOn: 0 | 1): number | null {
  const first = buckets([], metric, range, today, weekStartsOn)[0];
  return first ? combine(between(series, first.start, today), metric.agg) : null;
}

/** Percent change of the last `days` days against the `days` before them. */
export function change(series: Point[], metric: Metric, days: number, today: Day): number | null {
  const now = combine(between(series, addDays(today, 1 - days), today), metric.agg);
  const before = combine(between(series, addDays(today, 1 - 2 * days), addDays(today, -days)), metric.agg);
  return now === null || !before ? null : ((now - before) / before) * 100;
}
