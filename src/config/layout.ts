import type { Tile } from '@/core/types';

/** The starting dashboard. Changes made in the app are saved separately and win over this. */
export const defaultLayout: Tile[] = [
  { id: 'sleep', view: 'stat', metric: 'sleep_hours', size: '1x1', tone: 'accent' },
  { id: 'load', view: 'stat', metric: 'training_load', size: '1x2', tone: 'panel' },
  { id: 'distance', view: 'bars', metric: 'distance', size: '2x2', tone: 'panel' },
  { id: 'steps', view: 'stat', metric: 'steps', size: '1x1', tone: 'panel' },
  { id: 'activities', view: 'activities', metric: 'workouts', size: '1x3', tone: 'panel' },
  { id: 'insights', view: 'insights', size: '1x3', tone: 'accent' },
  { id: 'active', view: 'progress', metric: 'active_hours', size: '1x2', tone: 'panel' },
  { id: 'recovery', view: 'ring', metric: 'recovery', size: '1x2', tone: 'panel' },
  { id: 'customize', view: 'customize', size: '2x1', tone: 'raised' },
];

/** Metrics in the top bar: left group shows latest values, right group shows weekly change. */
export const ticker = {
  latest: ['resting_hr', 'hrv', 'vo2max', 'stress'],
  trend: 'distance',
} as const;
