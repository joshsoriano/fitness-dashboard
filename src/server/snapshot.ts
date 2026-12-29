import 'server-only';
import { addDays, localDay } from '@/core/dates';
import { metricIds, metrics, type MetricId } from '@/core/metrics';
import type { Point, Snapshot, SourceId } from '@/core/types';
import { sources } from '@/sources';
import { sampleData } from '@/sources/sample';
import { purgeExpired, readActivities, readSamples } from './db';
import { readSyncState } from './sync';

/** Everything the UI needs, in one object. Widgets never talk to a source or the database. */
export function snapshot(): Snapshot {
  purgeExpired();
  const today = localDay(new Date());
  const status = sources.map((source) => {
    const state = readSyncState(source.id);
    return { id: source.id, name: source.name, configured: source.configured(), connected: source.connected(), lastSync: state?.at ?? null, note: state?.note ?? null };
  });

  const rows = readSamples(addDays(today, -400));
  if (!rows.length) return { mode: 'sample', today, ...sampleData(today), origin: {}, sources: status };

  const bySource = new Map<string, Point[]>();
  for (const { source, metric, date, value } of rows) {
    const key = `${source} ${metric}`;
    if (!bySource.has(key)) bySource.set(key, []);
    bySource.get(key)!.push({ date, value });
  }
  const series: Partial<Record<MetricId, Point[]>> = {}, origin: Partial<Record<MetricId, SourceId>> = {};
  for (const id of metricIds) {
    const source = metrics[id].sources.find((s) => bySource.has(`${s} ${id}`));
    if (source) {
      series[id] = bySource.get(`${source} ${id}`)!;
      origin[id] = source;
    }
  }
  const activities = sources.map((s) => readActivities(s.id, 60)).find((list) => list.length) ?? [];
  return { mode: 'live', today, series, origin, activities, sources: status };
}
