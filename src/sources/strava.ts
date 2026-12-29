import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { decodePolyline, routeShape } from '@/core/route';
import type { MetricId } from '@/core/metrics';
import type { Activity, Sample } from '@/core/types';
import { kv } from '@/server/db';
import { env } from '@/server/env';
import type { DataSource } from './types';

const RUNS = new Set(['Run', 'TrailRun', 'VirtualRun']);
const TOKENS = 'strava.tokens', STATE = 'strava.state';
const tokenSchema = z.object({ access_token: z.string(), refresh_token: z.string(), expires_at: z.number() });
type Tokens = z.infer<typeof tokenSchema>;

const activitySchema = z.object({
  id: z.number(),
  name: z.string(),
  sport_type: z.string(),
  start_date_local: z.string(),
  distance: z.number(),
  moving_time: z.number(),
  total_elevation_gain: z.number().nullish(),
  map: z.object({ summary_polyline: z.string().nullish() }).nullish(),
});
export type StravaActivity = z.infer<typeof activitySchema>;

async function requestTokens(params: Record<string, string>): Promise<Tokens> {
  const response = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: env.strava.clientId, client_secret: env.strava.clientSecret, ...params }),
  });
  if (!response.ok) throw new Error(`Strava sign-in failed (${response.status}).`);
  const tokens = tokenSchema.parse(await response.json());
  kv.set(TOKENS, tokens); // Strava can rotate the refresh token on any response
  return tokens;
}

async function accessToken(): Promise<string> {
  const tokens = kv.get<Tokens>(TOKENS);
  if (!tokens) throw new Error('Strava is not connected.');
  if (tokens.expires_at * 1000 > Date.now() + 5 * 60_000) return tokens.access_token;
  return (await requestTokens({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token })).access_token;
}

export function mapActivities(raw: StravaActivity[]): { samples: Sample[]; activities: Activity[] } {
  const totals = new Map<string, Sample>();
  const add = (metric: MetricId, date: string, value: number) => {
    const key = `${metric} ${date}`;
    const existing = totals.get(key);
    if (existing) existing.value += value;
    else totals.set(key, { metric, date, value });
  };
  const activities = raw.map((a): Activity => {
    const date = a.start_date_local.slice(0, 10);
    add('workouts', date, 1);
    add('distance', date, a.distance / 1000);
    add('run_distance', date, RUNS.has(a.sport_type) ? a.distance / 1000 : 0);
    add('active_hours', date, a.moving_time / 3600);
    add('elevation', date, a.total_elevation_gain ?? 0);
    const line = a.map?.summary_polyline;
    return {
      id: String(a.id), sport: a.sport_type, name: a.name, date,
      distanceKm: a.distance ? a.distance / 1000 : null,
      minutes: Math.round(a.moving_time / 60),
      route: line ? routeShape(decodePolyline(line)) : null,
    };
  });
  return { samples: [...totals.values()], activities };
}

export const strava: DataSource = {
  id: 'strava',
  name: 'Strava',
  configured: () => Boolean(env.strava.clientId && env.strava.clientSecret),
  connected: () => kv.get(TOKENS) !== null,

  async authorizeUrl() {
    const state = randomBytes(16).toString('hex');
    kv.set(STATE, state);
    const query = new URLSearchParams({
      client_id: env.strava.clientId, redirect_uri: `${env.appUrl}/api/connect/strava/callback`,
      response_type: 'code', approval_prompt: 'auto', scope: 'read,activity:read_all', state,
    });
    return `https://www.strava.com/oauth/authorize?${query}`;
  },

  async finishAuth(params) {
    const expected = kv.get<string>(STATE);
    kv.delete(STATE);
    if (!expected || params.get('state') !== expected) throw new Error('Strava sign-in expired. Start again.');
    const code = params.get('code');
    if (!code) throw new Error('Strava access was not granted.');
    if (!/activity:read/.test(params.get('scope') ?? '')) throw new Error('Strava needs the "View data about your activities" box ticked.');
    await requestTokens({ grant_type: 'authorization_code', code });
  },

  async sync(since) {
    const token = await accessToken();
    const after = Math.floor(new Date(`${since}T00:00:00`).getTime() / 1000);
    const raw: StravaActivity[] = [];
    const perPage = 200;
    for (let page = 1; ; page++) {
      const response = await fetch(`${env.strava.apiBase}/athlete/activities?after=${after}&per_page=${perPage}&page=${page}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 429) throw new Error('Strava rate limit reached. Try again in 15 minutes.');
      if (response.status === 401) throw new Error('Strava access was revoked. Reconnect it on the Sources page.');
      if (!response.ok) throw new Error(`Strava returned an error (${response.status}).`);
      const batch = z.array(activitySchema).parse(await response.json());
      raw.push(...batch);
      if (batch.length < perPage) break;
    }
    return mapActivities(raw);
  },

  async disconnect() {
    const tokens = kv.get<Tokens>(TOKENS);
    kv.delete(TOKENS, STATE);
    if (!tokens) return;
    const basic = Buffer.from(`${env.strava.clientId}:${env.strava.clientSecret}`).toString('base64');
    const response = await fetch('https://www.strava.com/oauth/revoke', {
      method: 'POST', headers: { Authorization: `Basic ${basic}` }, body: new URLSearchParams({ token: tokens.refresh_token }),
    });
    if (!response.ok) throw new Error('Removed here, but Strava did not confirm. Check strava.com/settings/apps.');
  },
};
