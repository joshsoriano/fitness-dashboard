import { metricIds, metrics, type MetricId } from './metrics';
import type { Point, Sample, SourceId } from './types';

/**
 * Picks one source per metric: the first in the metric's list that has data.
 * The same run can exist in several services, since watches upload to more than
 * one. Series are never added together or merged, so it can only count once.
 */
export function selectSeries(rows: (Sample & { source: SourceId })[]) {
  const found = new Map<string, Point[]>();
  for (const { source, metric, date, value } of rows) {
    const key = `${source} ${metric}`;
    if (!found.has(key)) found.set(key, []);
    found.get(key)!.push({ date, value });
  }
  const series: Partial<Record<MetricId, Point[]>> = {}, origin: Partial<Record<MetricId, SourceId>> = {};
  for (const id of metricIds) {
    const source = metrics[id].sources.find((s) => found.has(`${s} ${id}`));
    if (!source) continue;
    series[id] = found.get(`${source} ${id}`)!;
    origin[id] = source;
  }
  return { series, origin };
}
