import { addDays, addMonths, formatDay, startOfMonth, startOfWeek } from './dates';
import type { Metric } from './metrics';
import type { Day, Point } from './types';

export const ranges = ['7D', '5W', '6M', '12M'] as const;
export type Range = (typeof ranges)[number];
/** 8W is eight weeks including this one. YTD is every month of this calendar year. */
export type Span = Range | '8W' | 'YTD';
export interface Bucket { start: Day; tick: string; label: string; value: number | null }

const between = (series: Point[], from: Day, to: Day) => series.filter((p) => p.date >= from && p.date <= to);

/** Combines points the way the metric says to. Null means there is no data, which is not the same as zero. */
export function combine(points: Point[], agg: Metric['agg']): number | null {
  if (!points.length) return null;
  const sum = points.reduce((total, p) => total + p.value, 0);
  return agg === 'sum' ? sum : sum / points.length;
}

/** The headline number: the latest day, this week so far, or the last 7 days. */
export function headline(series: Point[], metric: Metric, today: Day, weekStartsOn: 0 | 1): { value: number | null; date: Day | null } {
  if (metric.period === 'week') return { value: combine(between(series, startOfWeek(today, weekStartsOn), today), metric.agg), date: today };
  if (metric.period === '7d') {
    const recent = between(series, addDays(today, -6), today);
    return { value: combine(recent, metric.agg), date: recent.at(-1)?.date ?? null };
  }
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

export function buckets(series: Point[], metric: Metric, range: Span, today: Day, weekStartsOn: 0 | 1): Bucket[] {
  const make = (start: Day, end: Day, tick: string, label: string): Bucket => ({ start, tick, label, value: combine(between(series, start, end), metric.agg) });
  if (range === '7D') {
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6);
      return make(day, day, formatDay(day, { weekday: 'narrow' }), formatDay(day, { weekday: 'short', month: 'short', day: 'numeric' }));
    });
  }
  if (range === '5W' || range === '8W') {
    const weeks = range === '5W' ? 5 : 8;
    const week = startOfWeek(today, weekStartsOn);
    return Array.from({ length: weeks }, (_, i) => {
      const start = addDays(week, (i - weeks + 1) * 7);
      return make(start, addDays(start, 6), formatDay(start, { month: 'numeric', day: 'numeric' }), `Week of ${formatDay(start)}`);
    });
  }
  const count = range === '6M' ? 6 : 12;
  // A calendar year keeps its unfinished months, so the chart fills in as the year goes on.
  const month = range === 'YTD' ? `${today.slice(0, 4)}-12-01` : startOfMonth(today);
  return Array.from({ length: count }, (_, i) => {
    const start = addMonths(month, i - count + 1);
    return make(start, addDays(addMonths(start, 1), -1), formatDay(start, { month: 'narrow' }), formatDay(start, { month: 'short', year: 'numeric' }));
  });
}

/** Total or average across everything the buckets cover. */
export function rangeValue(series: Point[], metric: Metric, range: Span, today: Day, weekStartsOn: 0 | 1): number | null {
  const first = buckets([], metric, range, today, weekStartsOn)[0];
  return first ? combine(between(series, first.start, today), metric.agg) : null;
}

/** Percent change of the last `days` days against the `days` before them. */
export function change(series: Point[], metric: Metric, days: number, today: Day): number | null {
  const now = combine(between(series, addDays(today, 1 - days), today), metric.agg);
  const before = combine(between(series, addDays(today, 1 - 2 * days), addDays(today, -days)), metric.agg);
  return now === null || !before ? null : ((now - before) / before) * 100;
}

/** How far the latest value has moved from the one `days` earlier, in stored units. */
export function difference(series: Point[], days: number): number | null {
  const last = series.at(-1);
  const before = last && series.findLast((p) => p.date <= addDays(last.date, -days));
  return last && before ? last.value - before.value : null;
}
