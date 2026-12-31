import { addDays, localDay } from '@/core/dates';
import type { SourceId } from '@/core/types';
import type { DataSource } from '@/sources/types';
import { clearSourceData, kv, replaceSourceData } from './db';

export interface SyncState { at: string | null; note: string | null }
export const readSyncState = (id: SourceId) => kv.get<SyncState>(`sync.${id}`);

/** Pulls the last 13 months from one source. A failure keeps the previous data and records why. */
export async function syncSource(source: DataSource): Promise<SyncState> {
  const since = addDays(localDay(new Date()), -400);
  let state: SyncState;
  try {
    const { samples, activities, note } = await source.sync(since);
    replaceSourceData(source.id, since, { samples, activities }, source.accumulates);
    state = { at: new Date().toISOString(), note: note ?? null };
  } catch (error) {
    state = { at: readSyncState(source.id)?.at ?? null, note: error instanceof Error ? error.message : 'Sync failed.' };
  }
  kv.set(`sync.${source.id}`, state);
  return state;
}

export async function disconnectSource(source: DataSource): Promise<void> {
  clearSourceData(source.id);
  kv.delete(`sync.${source.id}`);
  try {
    await source.disconnect();
  } catch (error) {
    kv.set(`sync.${source.id}`, { at: null, note: error instanceof Error ? error.message : 'Disconnect failed.' } satisfies SyncState);
  }
}
