import { describe, expect, it } from 'vitest';
import { buckets, change, combine, difference, fourWeekAverage, headline, rangeValue } from '@/core/aggregate';
import { addDays, addMonths, startOfWeek } from '@/core/dates';
import { formatDuration, formatTime, formatValue } from '@/core/format';
import { metricIds, metrics } from '@/core/metrics';
import { placeTile } from '@/core/arrange';
import { selectSeries } from '@/core/select';
import { sampleData } from '@/sources/sample';
import { defaultLayout } from '@/config/layout';
import { layoutSchema } from '@/server/layout';

const today = '2026-12-30'; // a Wednesday
const daily = (days: number, value: number) => Array.from({ length: days }, (_, i) => ({ date: addDays(today, i - days + 1), value }));

describe('dates', () => {
  it('handles week starts, month lengths and daylight saving', () => {
    expect(startOfWeek(today, 1)).toBe('2026-12-28');
    expect(startOfWeek(today, 0)).toBe('2026-12-27');
    expect(addMonths('2026-12-01', 2)).toBe('2027-02-01');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
  });
});

describe('aggregation', () => {
  it('keeps missing data apart from zero', () => {
    expect(combine([], 'sum')).toBeNull();
    expect(combine([{ date: today, value: 0 }], 'sum')).toBe(0);
    expect(formatValue(null, metrics.steps, 'metric')).toBe('--');
  });
  it('sums the week so far and averages the four full weeks before it', () => {
    expect(headline(daily(60, 10), metrics.distance, today, 1).value).toBe(30);
    expect(fourWeekAverage(daily(60, 10), metrics.distance, today, 1)).toBe(70);
    expect(fourWeekAverage(daily(60, 7), metrics.sleep_hours, today, 1)).toBe(7);
  });
  it('builds buckets ending with the current period', () => {
    const series = daily(400, 1);
    expect(buckets(series, metrics.distance, '7D', today, 1)).toHaveLength(7);
    expect(buckets(series, metrics.distance, '5W', today, 1).map((b) => b.value)).toEqual([7, 7, 7, 7, 3]);
    const months = buckets(series, metrics.distance, '12M', today, 1);
    expect([months[0]!.start, months.at(-1)!.start, months.at(-1)!.value]).toEqual(['2026-01-01', '2026-12-01', 30]);
  });
  it('covers eight weeks and the calendar year, leaving future months empty', () => {
    const series = daily(400, 1);
    expect(buckets(series, metrics.run_distance, '8W', today, 1).map((b) => b.value)).toEqual([7, 7, 7, 7, 7, 7, 7, 3]);
    const march = '2026-03-10', year = buckets(series.filter((p) => p.date <= march), metrics.run_distance, 'YTD', march, 1);
    expect(year.map((b) => b.value)).toEqual([31, 28, 10, ...Array(9).fill(null)]);
    expect(rangeValue(series, metrics.run_distance, 'YTD', march, 1)).toBe(69);
  });
  it('averages the last 7 days for scores and measures drift', () => {
    const series = daily(10, 80).map((p, i) => (i < 3 ? { ...p, value: 0 } : p));
    expect(headline(series, metrics.sleep_score, today, 1).value).toBe(80);
    expect(difference(daily(40, 5).map((p, i) => ({ ...p, value: i })), 28)).toBe(28);
    expect(difference(daily(3, 5), 28)).toBeNull();
  });
  it('writes race times', () => {
    expect([5.7, 8, 0.75, 5.9999, 0].map(formatDuration)).toEqual(['5h 42m', '8h', '45m', '6h', '0m']);
    expect(formatValue(5.7, metrics.sleep_hours, 'imperial')).toBe('5h 42m');
    expect([1295, 3599.6, 12105].map(formatTime)).toEqual(['21:35', '1:00:00', '3:21:45']);
  });
  it('compares equal windows', () => {
    expect(change([...daily(14, 10)].map((p, i) => (i < 7 ? { ...p, value: 5 } : p)), metrics.distance, 7, today)).toBe(100);
    expect(change([], metrics.distance, 7, today)).toBeNull();
  });
});

it('sample data covers every metric and the default layout is valid', () => {
  const { series } = sampleData(today);
  for (const id of metricIds) expect(series[id].at(-1)?.date).toBe(today);
  expect(layoutSchema.safeParse(defaultLayout).success).toBe(true);
});

it('takes each metric from its listed source only, so another copy of a run cannot add to it', () => {
  const copy = 'other' as 'coros'; // a service the metric does not list
  const rows = [
    { source: copy, metric: 'run_distance' as const, date: today, value: 10 },
    { source: 'coros' as const, metric: 'run_distance' as const, date: today, value: 10 },
    { source: copy, metric: 'steps' as const, date: today, value: 5 },
  ];
  expect(selectSeries(rows)).toEqual({ series: { run_distance: [{ date: today, value: 10 }] }, origin: { run_distance: 'coros' } });
});

it('moves tiles within a side and across to the other', () => {
  const side = (layout: typeof defaultLayout, group: string) => layout.filter((t) => t.group === group).map((t) => t.id);
  const [first, second, third] = side(defaultLayout, 'running');
  expect(side(placeTile(defaultLayout, first!, 'running', 1), 'running').slice(0, 3)).toEqual([second, first, third]);
  expect(side(placeTile(defaultLayout, second!, 'running', 0), 'running').slice(0, 3)).toEqual([second, first, third]);
  const crossed = placeTile(defaultLayout, first!, 'health', Infinity);
  expect(side(crossed, 'health').at(-1)).toBe(first);
  expect(side(crossed, 'running')).not.toContain(first);
  expect(crossed).toHaveLength(defaultLayout.length);
});
