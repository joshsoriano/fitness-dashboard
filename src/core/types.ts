import type { MetricId } from './metrics';

export type SourceId = 'coros' | 'strava';
/** Calendar day in the user's local time, YYYY-MM-DD. */
export type Day = string;

/** One value for one metric on one day. This is the only shape widgets ever see. */
export interface Sample { metric: MetricId; date: Day; value: number }
export interface Point { date: Day; value: number }

export interface Activity {
  id: string;
  sport: string;
  name: string;
  date: Day;
  distanceKm: number | null;
  minutes: number;
  /** Route shape scaled to a 0-100 box. Real coordinates are never stored. */
  route: [number, number][] | null;
}

export type Size = '1x1' | '1x2' | '1x3' | '2x1' | '2x2';
export type Tone = 'panel' | 'accent' | 'raised';
/** Every kind of widget. Components are matched to these in widgets/registry.ts. */
export const viewIds = ['stat', 'weekly', 'yearly', 'bars', 'progress', 'ring', 'races', 'activities', 'insights', 'customize'] as const;
export type ViewId = (typeof viewIds)[number];
export interface Tile { id: string; view: ViewId; metric?: MetricId; size: Size; tone: Tone }

export interface SourceStatus {
  id: SourceId;
  name: string;
  configured: boolean;
  connected: boolean;
  lastSync: string | null;
  note: string | null;
}

export interface Snapshot {
  /** 'sample' until any source has synced real data. Sample and real data are never mixed. */
  mode: 'sample' | 'live';
  today: Day;
  series: Partial<Record<MetricId, Point[]>>;
  origin: Partial<Record<MetricId, SourceId>>;
  activities: Activity[];
  sources: SourceStatus[];
}
