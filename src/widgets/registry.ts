import type { ComponentType } from 'react';
import { metricIds, metricOf, type MetricId } from '@/core/metrics';
import { viewIds, type Size, type ViewId } from '@/core/types';
import { Activities } from './activities';
import { Bars } from './bars';
import { Customize } from './customize';
import { Weekly, Yearly } from './history';
import { Insights } from './insights';
import { Progress } from './progress';
import { Races } from './races';
import { Ring } from './ring';
import type { WidgetProps } from './shared';
import { Stat } from './stat';

interface View {
  label: string;
  /** First size is the default. */
  sizes: [Size, ...Size[]];
  /** Which metrics it can show. Leave out for a widget that isn't about one metric. */
  accepts?: (id: MetricId) => boolean;
  Component: ComponentType<WidgetProps>;
}

const hasGoal = (id: MetricId) => (metricOf(id).goal ?? metricOf(id).outOf) !== undefined;
const isTotal = (id: MetricId) => metricOf(id).agg === 'sum';

/** Every kind of widget. To add one: write the component, add its id to viewIds in core/types.ts, list it here. */
export const views: Record<ViewId, View> = {
  stat: { label: 'Number', sizes: ['1x1', '1x2'], accepts: () => true, Component: Stat },
  weekly: { label: 'This week', sizes: ['2x2'], accepts: isTotal, Component: Weekly },
  yearly: { label: 'This year', sizes: ['2x2'], accepts: isTotal, Component: Yearly },
  bars: { label: 'Chart', sizes: ['2x2'], accepts: () => true, Component: Bars },
  progress: { label: 'Progress', sizes: ['1x2', '1x1'], accepts: hasGoal, Component: Progress },
  ring: { label: 'Ring', sizes: ['1x2'], accepts: hasGoal, Component: Ring },
  races: { label: 'Race predictions', sizes: ['1x2'], Component: Races },
  activities: { label: 'Latest activities', sizes: ['1x3'], Component: Activities },
  insights: { label: 'Insights', sizes: ['1x3'], Component: Insights },
  customize: { label: 'Customize button', sizes: ['2x1', '1x1'], Component: Customize },
};

export const metricViews = viewIds.filter((id) => views[id].accepts);
export const otherViews = viewIds.filter((id) => !views[id].accepts);
export const libraryCount = metricIds.reduce((n, id) => n + metricViews.filter((v) => views[v].accepts!(id)).length, otherViews.length);
