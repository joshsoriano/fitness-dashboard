import { addDays } from '@/core/dates';
import type { MetricId } from '@/core/metrics';
import type { Activity, Day, Sample } from '@/core/types';

/** A workout as any source reports it. */
export interface Workout {
  id: string;
  sport: string;
  name: string;
  date: Day;
  isRun: boolean;
  distanceKm: number | null;
  hours: number;
  route: Activity['route'];
  /** Leave out when the source doesn't report it. */
  elevationM?: number;
  load?: number;
}

export const toActivity = ({ id, sport, name, date, distanceKm, hours, route }: Workout): Activity =>
  ({ id, sport, name, date, distanceKm, minutes: Math.round(hours * 60), route });

/**
 * Adds workouts up into daily totals. Days off count as zero from the first
 * workout onward, so a rest week reads 0 rather than "no data".
 */
export function dailyTotals(workouts: Workout[], today: Day): Sample[] {
  const values: [MetricId, (w: Workout) => number | undefined][] = [
    ['workouts', () => 1],
    ['distance', (w) => w.distanceKm ?? 0],
    ['run_distance', (w) => (w.isRun ? w.distanceKm ?? 0 : 0)],
    ['active_hours', (w) => w.hours],
    ['elevation', (w) => w.elevationM],
    ['training_load', (w) => w.load],
  ];
  const first = workouts.reduce<Day | null>((min, w) => (min && min < w.date ? min : w.date), null);
  if (!first) return [];
  return values.flatMap(([metric, valueOf]) => {
    const totals = new Map<Day, number>();
    let reported = false;
    for (let day = first; day <= today; day = addDays(day, 1)) totals.set(day, 0);
    for (const w of workouts) {
      const value = valueOf(w);
      if (value !== undefined) reported = true;
      totals.set(w.date, (totals.get(w.date) ?? 0) + (value ?? 0));
    }
    return reported ? [...totals].map(([date, value]) => ({ metric, date, value })) : [];
  });
}
