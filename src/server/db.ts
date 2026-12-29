import { chmodSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Activity, Sample, SourceId } from '@/core/types';
import type { MetricId } from '@/core/metrics';
import { env } from './env';

/** Days each source's data may be kept after it was fetched. Strava's API policy (6.2) caps this at 7. */
const RETENTION_DAYS: Partial<Record<SourceId, number>> = { strava: 7 };

const globals = globalThis as { fitnessDb?: DatabaseSync };

function open(): DatabaseSync {
  mkdirSync(env.dataDir, { recursive: true, mode: 0o700 });
  const file = path.join(env.dataDir, 'fitness.db');
  const db = new DatabaseSync(file);
  chmodSync(file, 0o600); // holds sign-in tokens and health data
  db.exec(`
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS samples (
      source TEXT NOT NULL, metric TEXT NOT NULL, date TEXT NOT NULL, value REAL NOT NULL, fetched_at INTEGER NOT NULL,
      PRIMARY KEY (source, metric, date)
    );
    CREATE TABLE IF NOT EXISTS activities (
      source TEXT NOT NULL, id TEXT NOT NULL, date TEXT NOT NULL, json TEXT NOT NULL, fetched_at INTEGER NOT NULL,
      PRIMARY KEY (source, id)
    );
  `);
  return db;
}

// Kept on globalThis so hot reloads reuse one connection.
const db = () => (globals.fitnessDb ??= open());

export const kv = {
  get<T>(key: string): T | null {
    const row = db().prepare('SELECT value FROM kv WHERE key = ?').get(key) as { value: string } | undefined;
    return row ? (JSON.parse(row.value) as T) : null;
  },
  set(key: string, value: unknown): void {
    db().prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').run(key, JSON.stringify(value));
  },
  delete(...keys: string[]): void {
    const remove = db().prepare('DELETE FROM kv WHERE key = ?');
    for (const key of keys) remove.run(key);
  },
};

/** Replaces everything held for a source from `since` onward, so items deleted upstream disappear here too. */
export function replaceSourceData(source: SourceId, since: string, data: { samples: Sample[]; activities: Activity[] }): void {
  const now = Date.now();
  const d = db();
  d.exec('BEGIN');
  try {
    d.prepare('DELETE FROM samples WHERE source = ? AND date >= ?').run(source, since);
    d.prepare('DELETE FROM activities WHERE source = ? AND date >= ?').run(source, since);
    const sample = d.prepare('INSERT OR REPLACE INTO samples (source, metric, date, value, fetched_at) VALUES (?, ?, ?, ?, ?)');
    for (const s of data.samples) sample.run(source, s.metric, s.date, s.value, now);
    const activity = d.prepare('INSERT OR REPLACE INTO activities (source, id, date, json, fetched_at) VALUES (?, ?, ?, ?, ?)');
    for (const a of data.activities) activity.run(source, a.id, a.date, JSON.stringify(a), now);
    d.exec('COMMIT');
  } catch (error) {
    d.exec('ROLLBACK');
    throw error;
  }
}

export function clearSourceData(source: SourceId): void {
  db().prepare('DELETE FROM samples WHERE source = ?').run(source);
  db().prepare('DELETE FROM activities WHERE source = ?').run(source);
}

export function purgeExpired(now = Date.now()): void {
  for (const [source, days] of Object.entries(RETENTION_DAYS)) {
    const cutoff = now - days * 86_400_000;
    db().prepare('DELETE FROM samples WHERE source = ? AND fetched_at < ?').run(source, cutoff);
    db().prepare('DELETE FROM activities WHERE source = ? AND fetched_at < ?').run(source, cutoff);
  }
}

export function readSamples(since: string): (Sample & { source: SourceId })[] {
  return db().prepare('SELECT source, metric, date, value FROM samples WHERE date >= ? ORDER BY date').all(since) as unknown as (Sample & { source: SourceId; metric: MetricId })[];
}

export function readActivities(source: SourceId, limit: number): Activity[] {
  const rows = db().prepare('SELECT json FROM activities WHERE source = ? ORDER BY date DESC, id DESC LIMIT ?').all(source, limit) as { json: string }[];
  return rows.map((row) => JSON.parse(row.json) as Activity);
}
