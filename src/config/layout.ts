import type { Tile } from '@/core/types';

/** The starting dashboard. Changes made in the app are saved separately and win over this. */
export const defaultLayout: Tile[] = [
  { id: 'miles-week', view: 'weekly', metric: 'run_distance', size: '2x2', tone: 'panel' },
  { id: 'miles-year', view: 'yearly', metric: 'run_distance', size: '2x2', tone: 'panel' },

  { id: 'load', view: 'stat', metric: 'training_load', size: '1x2', tone: 'panel' },
  { id: 'base', view: 'stat', metric: 'base_fitness', size: '1x1', tone: 'panel' },
  { id: 'races', view: 'races', size: '1x2', tone: 'panel' },
  { id: 'sleep', view: 'stat', metric: 'sleep_hours', size: '1x1', tone: 'accent' },
  { id: 'hrv', view: 'stat', metric: 'hrv', size: '1x1', tone: 'panel' },
  { id: 'sleep-score', view: 'stat', metric: 'sleep_score', size: '1x1', tone: 'panel' },

  { id: 'activities', view: 'activities', metric: 'workouts', size: '1x3', tone: 'panel' },
  { id: 'insights', view: 'insights', size: '1x3', tone: 'accent' },
  { id: 'active', view: 'progress', metric: 'active_hours', size: '1x2', tone: 'panel' },
  { id: 'recovery', view: 'ring', metric: 'recovery', size: '1x2', tone: 'panel' },
  { id: 'steps', view: 'stat', metric: 'steps', size: '1x1', tone: 'panel' },
  { id: 'customize', view: 'customize', size: '1x1', tone: 'raised' },
];

/** Metrics in the top bar: left group shows latest values, right group shows weekly change. */
export const ticker = {
  latest: ['resting_hr', 'hrv', 'vo2max', 'stress'],
  trend: 'run_distance',
} as const;
