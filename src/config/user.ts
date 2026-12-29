import type { MetricId } from '@/core/metrics';

/** Personal preferences. Edit freely; everything else reads from here. */
export const user = {
  name: 'Athlete',
  units: 'imperial' as 'imperial' | 'metric',
  weekStartsOn: 1 as 0 | 1, // 0 = Sunday, 1 = Monday
  /** Overrides the default goals in core/metrics.ts. Use the metric's stored unit (km, m, hours). */
  goals: {} as Partial<Record<MetricId, number>>,
};
