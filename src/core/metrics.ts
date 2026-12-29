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
  category: CategoryId;
  /** Stored unit. km and m are converted for display when units are imperial. */
  unit: 'h' | 'bpm' | 'ms' | 'km' | 'm' | 'kcal' | '%' | '';
  decimals: number;
  /** How days combine into weeks and months. */
  agg: 'sum' | 'avg';
  /** What the headline number covers. */
  period: 'day' | 'week';
  /** Target for one period, in the stored unit. */
  goal?: number;
  /** Which direction is an improvement, if either. */
  better?: 'up' | 'down';
  /** In priority order. The first source with data supplies the whole series; sources are never blended. */
  sources: SourceId[];
}

const define = <K extends string>(m: Record<K, Metric>) => m;

export const metrics = define({
  recovery: { label: 'Recovery', category: 'recovery', unit: '%', decimals: 0, agg: 'avg', period: 'day', goal: 100, better: 'up', sources: ['coros'] },
  hrv: { label: 'HRV', category: 'recovery', unit: 'ms', decimals: 0, agg: 'avg', period: 'day', better: 'up', sources: ['coros'] },
  resting_hr: { label: 'Resting HR', category: 'recovery', unit: 'bpm', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },
  stress: { label: 'Stress', category: 'recovery', unit: '', decimals: 0, agg: 'avg', period: 'day', better: 'down', sources: ['coros'] },

  sleep_hours: { label: 'Sleep', category: 'sleep', unit: 'h', decimals: 1, agg: 'avg', period: 'day', goal: 8, better: 'up', sources: ['coros'] },
  deep_sleep: { label: 'Deep sleep', category: 'sleep', unit: 'h', decimals: 1, agg: 'avg', period: 'day', goal: 1.5, better: 'up', sources: ['coros'] },

  training_load: { label: 'Training load', category: 'training', unit: '', decimals: 0, agg: 'sum', period: 'week', goal: 500, sources: ['coros'] },
  vo2max: { label: 'VO2 max', category: 'training', unit: '', decimals: 0, agg: 'avg', period: 'day', better: 'up', sources: ['coros'] },
  distance: { label: 'Distance', category: 'training', unit: 'km', decimals: 1, agg: 'sum', period: 'week', goal: 48, sources: ['coros', 'strava'] },
  active_hours: { label: 'Workout time', category: 'training', unit: 'h', decimals: 1, agg: 'sum', period: 'week', goal: 6, sources: ['coros', 'strava'] },
  workouts: { label: 'Workouts', category: 'training', unit: '', decimals: 0, agg: 'sum', period: 'week', goal: 5, sources: ['coros', 'strava'] },
  elevation: { label: 'Elevation gain', category: 'training', unit: 'm', decimals: 0, agg: 'sum', period: 'week', sources: ['coros', 'strava'] },

  steps: { label: 'Steps', category: 'daily', unit: '', decimals: 0, agg: 'sum', period: 'day', goal: 10000, better: 'up', sources: ['coros'] },
  calories: { label: 'Calories', category: 'daily', unit: 'kcal', decimals: 0, agg: 'sum', period: 'day', sources: ['coros'] },
});
export type MetricId = keyof typeof metrics;
export const metricIds = Object.keys(metrics) as MetricId[];
export const metricOf = (id: MetricId): Metric => metrics[id];
