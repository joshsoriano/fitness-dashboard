import 'server-only';
import { addDays, localDay } from '@/core/dates';
import { selectSeries } from '@/core/select';
import type { Snapshot } from '@/core/types';
import { sources } from '@/sources';
import { sampleData } from '@/sources/sample';
import { readActivities, readSamples } from './db';
import { readSyncState } from './sync';

/** Everything the UI needs, in one object. Widgets never talk to a source or the database. */
export function snapshot(): Snapshot {
  const today = localDay(new Date());
  const status = sources.map((source) => {
    const state = readSyncState(source.id);
    return { id: source.id, name: source.name, connected: source.connected(), lastSync: state?.at ?? null, note: state?.note ?? null };
  });

  const rows = readSamples(addDays(today, -400));
  if (!rows.length) return { mode: 'sample', today, ...sampleData(today), origin: {}, sources: status };

  const { series, origin } = selectSeries(rows);
  // Listed workouts come from the same source as the workout count, so the two always agree.
  const activities = origin.workouts ? readActivities(origin.workouts, 60) : [];
  return { mode: 'live', today, series, origin, activities, sources: status };
}
