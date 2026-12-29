import { z } from 'zod';
import { defaultLayout } from '@/config/layout';
import { metricIds, type MetricId } from '@/core/metrics';
import type { Tile } from '@/core/types';
import { kv } from './db';

export const layoutSchema = z.array(z.object({
  id: z.string().min(1).max(64),
  view: z.enum(['stat', 'progress', 'ring', 'bars', 'activities', 'insights', 'customize']),
  metric: z.enum(metricIds as [MetricId, ...MetricId[]]).optional(),
  size: z.enum(['1x1', '1x2', '1x3', '2x1', '2x2']),
  tone: z.enum(['panel', 'accent', 'raised']),
})).max(60);

/** The saved layout, or the default if there is none or it no longer matches the catalog. */
export function readLayout(): Tile[] {
  const saved = layoutSchema.safeParse(kv.get('layout'));
  return saved.success ? saved.data : defaultLayout;
}
export const saveLayout = (layout: Tile[]) => kv.set('layout', layout);
export const resetLayout = () => kv.delete('layout');
