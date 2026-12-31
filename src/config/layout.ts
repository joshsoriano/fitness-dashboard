import type { GroupId, Tile } from '@/core/types';

/** The sides of the dashboard, in order: left to right on wide screens, top to bottom on narrow ones. */
export const groups: { id: GroupId; label: string }[] = [
  { id: 'running', label: 'Running' },
  { id: 'health', label: 'Health' },
];

/** The starting dashboard. Changes made in the app are saved separately and win over this. */
export const defaultLayout: Tile[] = [
  { id: 'miles-week', group: 'running', view: 'weekly', metric: 'run_distance', size: '1x1', tone: 'panel' },
  { id: 'miles-year', group: 'running', view: 'yearly', metric: 'run_distance', size: '1x1', tone: 'panel' },
  { id: 'load', group: 'running', view: 'stat', metric: 'training_load', size: '1x1', tone: 'panel' },
  { id: 'base', group: 'running', view: 'stat', metric: 'base_fitness', size: '1x1', tone: 'panel' },
  { id: 'races', group: 'running', view: 'races', size: '1x1', tone: 'panel' },
  { id: 'vo2max', group: 'running', view: 'stat', metric: 'vo2max', size: '1x1', tone: 'panel' },
  { id: 'activities', group: 'running', view: 'activities', metric: 'workouts', size: '1x1', tone: 'panel' },
  { id: 'active', group: 'running', view: 'progress', metric: 'active_hours', size: '1x1', tone: 'panel' },

  { id: 'sleep', group: 'health', view: 'stat', metric: 'sleep_hours', size: '1x1', tone: 'accent' },
  { id: 'sleep-score', group: 'health', view: 'stat', metric: 'sleep_score', size: '1x1', tone: 'panel' },
  { id: 'hrv', group: 'health', view: 'stat', metric: 'hrv', size: '1x1', tone: 'panel' },
  { id: 'resting-hr', group: 'health', view: 'stat', metric: 'resting_hr', size: '1x1', tone: 'panel' },
  { id: 'recovery', group: 'health', view: 'ring', metric: 'recovery', size: '1x1', tone: 'panel' },
  { id: 'steps', group: 'health', view: 'stat', metric: 'steps', size: '1x1', tone: 'panel' },
  { id: 'insights', group: 'health', view: 'insights', size: '1x1', tone: 'accent' },
  { id: 'customize', group: 'health', view: 'customize', size: '1x1', tone: 'raised' },
];

/** Metrics in the top bar: left group shows latest values, right group shows weekly change. */
export const ticker = {
  latest: ['resting_hr', 'hrv', 'vo2max', 'stress'],
  trend: 'run_distance',
} as const;
