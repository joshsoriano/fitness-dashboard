import type { MetricId } from '@/core/metrics';
import type { Activity, Labels, Sample, SourceId } from '@/core/types';

export interface SyncResult { samples: Sample[]; activities: Activity[]; labels?: Labels; note?: string }

/**
 * Everything the app needs from a data provider. To add one: implement this,
 * list it in sources/index.ts, and add its id to SourceId.
 */
export interface DataSource {
  id: SourceId;
  name: string;
  /** Metrics the provider only gives a current value for. Each sync adds to their history instead of replacing it. */
  accumulates?: MetricId[];
  connected(): boolean;
  /** Starts sign-in and returns the provider URL to send the browser to. */
  authorizeUrl(): Promise<string>;
  /** Finishes sign-in using the query string the provider sent back. */
  finishAuth(params: URLSearchParams): Promise<void>;
  /** Fetches everything from `since` (YYYY-MM-DD) to now. */
  sync(since: string): Promise<SyncResult>;
  /** Forgets credentials, revoking them with the provider where possible. */
  disconnect(): Promise<void>;
}
