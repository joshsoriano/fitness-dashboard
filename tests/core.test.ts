import { describe, expect, it } from 'vitest';
import { buckets, change, combine, fourWeekAverage, headline } from '@/core/aggregate';
import { addDays, addMonths, startOfWeek } from '@/core/dates';
import { formatValue } from '@/core/format';
import { metricIds, metrics } from '@/core/metrics';
import { decodePolyline, routeShape } from '@/core/route';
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
  it('compares equal windows', () => {
    expect(change([...daily(14, 10)].map((p, i) => (i < 7 ? { ...p, value: 5 } : p)), metrics.distance, 7, today)).toBe(100);
    expect(change([], metrics.distance, 7, today)).toBeNull();
  });
});

describe('routes', () => {
  it("decodes Google's reference polyline and drops the location", () => {
    const track = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
    expect(track).toEqual([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
    const shape = routeShape(track)!;
    expect(shape.flat().every((n) => n >= 0 && n <= 100)).toBe(true);
    expect(routeShape([[1, 1], [1, 1]])).toBeNull();
  });
});

it('sample data covers every metric and the default layout is valid', () => {
  const { series } = sampleData(today);
  for (const id of metricIds) expect(series[id].at(-1)?.date).toBe(today);
  expect(layoutSchema.safeParse(defaultLayout).success).toBe(true);
});
