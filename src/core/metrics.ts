import type { SourceId } from './types';

/**
 * The metric catalog: the one place that says what the dashboard can show.
 * Add a category or a metric here and it appears in the module library, the
 * Data page and every compatible widget with no other UI changes.
 */
export const categories = {
  recovery: 'Recovery',
  sleep: 'Sleep',
  training: 'Training',
  daily: 'Daily activity',
} as const;
export type CategoryId = keyof typeof categories;

export interface Metric {
  label: string;
  /** Wording for the headline number, when the label alone doesn't say what it covers. */
  title?: string;
  category: CategoryId;
  /** Stored unit. km and m are converted for display when units are imperial. 'time' is seconds, shown as h:mm:ss. 'hm' is hours, shown as 5h 42m. */
  unit: 'time' | 'hm' | 'h' | 'bpm' | 'ms' | 'km' | 'm' | 'kcal' | '%' | '';
  decimals: number;
  /** How days combine into weeks and months. */
  agg: 'sum' | 'avg';
  /** What the headline number covers: the latest day, this week so far, or the last 7 days. */
  period: 'day' | 'week' | '7d';
  /** Measured overnight and dated by the morning you wake up, so yesterday's value is already out of date. */
  nightly?: boolean;
  /** Target for one period, in the stored unit. */
  goal?: number;
  /** Top of a fixed scale, for scores. */
  outOf?: number;
  /** A related metric's value for the same day, shown small in the corner of the tile. */
  beside?: { id: string; label: string };
  /** Which direction is an improvement, if either. */
  better?: 'up' | 'down';
  /** In priority order. The first source with data supplies the whole series; sources are never blended. */
  sources: SourceId[];
}

const define = <K extends string>(m: Record<K, Metric>) => m;

export const metrics = define({
  recovery: { label: 'Recovery', category: 'recovery', unit: '%', decimals: 0, agg: 'avg', period: 'day', outOf: 100, better: 'up', sources: ['coros'] },
  hrv: { label: 'Overnight HRV', category: 'recovery', unit: 'ms', decimals: 0, agg: 'avg', period: 'day', nightly: true, better: 'up', sources: ['coros'] },
  resting_hr: { label: 'Resting HR', category: 'recovery', unit: 'bpm', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },
  stress: { label: 'Stress', category: 'recovery', unit: '', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },

  sleep_hours: { label: 'Sleep', title: 'Sleep last night', category: 'sleep', unit: 'hm', decimals: 1, agg: 'avg', period: 'day', nightly: true, goal: 8, beside: { id: 'sleep_score', label: 'Score' }, better: 'up', sources: ['coros'] },
  sleep_score: { label: 'Sleep score', title: 'Sleep score, 7-day avg', category: 'sleep', unit: '', decimals: 0, agg: 'avg', period: '7d', outOf: 100, better: 'up', sources: ['coros'] },
  deep_sleep: { label: 'Deep sleep', category: 'sleep', unit: 'hm', decimals: 1, agg: 'avg', period: 'day', nightly: true, goal: 1.5, better: 'up', sources: ['coros'] },

  training_load: { label: 'Training load', title: 'Weekly training load', category: 'training', unit: '', decimals: 0, agg: 'sum', period: 'week', goal: 500, sources: ['coros'] },
  base_fitness: { label: 'Base fitness', category: 'training', unit: '', decimals: 0, agg: 'avg', period: 'day', better: 'up', sources: ['coros'] },
  race_5k: { label: '5K prediction', category: 'training', unit: 'time', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },
  race_10k: { label: '10K prediction', category: 'training', unit: 'time', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },
  race_half: { label: 'Half marathon prediction', category: 'training', unit: 'time', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },
  race_marathon: { label: 'Marathon prediction', category: 'training', unit: 'time', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },
  run_distance: { label: 'Run distance', category: 'training', unit: 'km', decimals: 1, agg: 'sum', period: 'week', sources: ['coros'] },
  vo2max: { label: 'VO2 max', category: 'training', unit: '', decimals: 0, agg: 'avg', period: 'day', better: 'up', sources: ['coros'] },
  distance: { label: 'All-sport distance', category: 'training', unit: 'km', decimals: 1, agg: 'sum', period: 'week', goal: 48, sources: ['coros'] },
  active_hours: { label: 'Workout time', category: 'training', unit: 'h', decimals: 1, agg: 'sum', period: 'week', goal: 6, sources: ['coros'] },
  workouts: { label: 'Workouts', category: 'training', unit: '', decimals: 0, agg: 'sum', period: 'week', goal: 5, sources: ['coros'] },
  elevation: { label: 'Elevation gain', category: 'training', unit: 'm', decimals: 0, agg: 'sum', period: 'week', sources: ['coros'] },

  steps: { label: 'Steps', category: 'daily', unit: '', decimals: 0, agg: 'sum', period: 'day', goal: 10000, better: 'up', sources: ['coros'] },
  calories: { label: 'Active calories', category: 'daily', unit: 'kcal', decimals: 0, agg: 'sum', period: 'day', sources: ['coros'] },
});
export type MetricId = keyof typeof metrics;
export const metricIds = Object.keys(metrics) as MetricId[];
export const metricOf = (id: MetricId): Metric => metrics[id];
