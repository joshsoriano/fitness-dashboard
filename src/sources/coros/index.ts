import { randomBytes } from 'node:crypto';
import { auth, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { OAuthClientInformationMixed, OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js';
import { addDays, localDay } from '@/core/dates';
import type { Sample } from '@/core/types';
import { kv } from '@/server/db';
import { env } from '@/server/env';
import type { DataSource } from '../types';
import { dailyTotals, toActivity, type Workout } from '../workouts';
import { chunks, parseDaily, parseDetail, parseFitness, parseHrv, parseHrvLabel, parseLoadLabel, parsePredictions, parseRecovery, parseRecoveryLabel, parseSleep, parseWorkouts, type WorkoutDetail } from './parse';

const key = { client: 'coros.client', tokens: 'coros.tokens', verifier: 'coros.verifier', state: 'coros.state', details: 'coros.details' };

/** COROS also offers tools that change the account. Only these read-only ones may be called. */
type ReadTool = 'querySportRecords' | 'queryActivitySummary' | 'querySleepOverview' | 'querySleepHrv' | 'queryDailyHealthData' | 'queryEvoLab';

/** Runs at most `max` calls at a time. */
function limit<A extends unknown[], R>(max: number, run: (...args: A) => Promise<R>) {
  let active = 0;
  const waiting: (() => void)[] = [];
  return async (...args: A): Promise<R> => {
    if (active >= max) await new Promise<void>((next) => waiting.push(next));
    else active++;
    try {
      return await run(...args);
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  };
}

/** COROS answers at mcp.coros.com but names a regional host (such as mcpus.coros.com) as the resource. Accept only its own hosts. */
export function checkResource(serverUrl: string | URL, resource?: string): URL {
  const server = new URL(serverUrl);
  if (!resource) return server;
  const url = new URL(resource);
  const sameSite = url.protocol === 'https:' && url.hostname.endsWith('.coros.com') && server.hostname.endsWith('.coros.com');
  if (!sameSite && url.origin !== server.origin) throw new Error(`Unexpected COROS sign-in host: ${url.host}`);
  return url;
}

function provider(onRedirect: (url: URL) => void): OAuthClientProvider {
  const redirectUrl = `${env.appUrl}/api/connect/coros/callback`;
  return {
    redirectUrl,
    clientMetadata: {
      client_name: 'Fitness Dashboard', redirect_uris: [redirectUrl],
      grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'],
      token_endpoint_auth_method: 'none', scope: 'openid mcp.tools offline_access',
    },
    state: () => {
      const state = randomBytes(16).toString('hex');
      kv.set(key.state, state);
      return state;
    },
    clientInformation: () => kv.get<OAuthClientInformationMixed>(key.client) ?? undefined,
    saveClientInformation: (info) => kv.set(key.client, info),
    tokens: () => kv.get<OAuthTokens>(key.tokens) ?? undefined,
    // A refresh response may leave out the refresh token, which means the old one still applies.
    saveTokens: (tokens) => kv.set(key.tokens, { ...kv.get<OAuthTokens>(key.tokens), ...tokens }),
    redirectToAuthorization: onRedirect,
    saveCodeVerifier: (verifier) => kv.set(key.verifier, verifier),
    codeVerifier: () => kv.get<string>(key.verifier) ?? '',
    validateResourceURL: async (serverUrl, resource) => checkResource(serverUrl, resource),
    invalidateCredentials: (scope) => {
      if (scope === 'all' || scope === 'client') kv.delete(key.client);
      if (scope === 'all' || scope === 'tokens') kv.delete(key.tokens);
      if (scope === 'all' || scope === 'verifier') kv.delete(key.verifier);
    },
  };
}

export const coros: DataSource = {
  id: 'coros',
  name: 'COROS',
  accumulates: ['race_5k', 'race_10k', 'race_half', 'race_marathon'],
  connected: () => kv.get(key.tokens) !== null,

  async authorizeUrl() {
    let target: URL | undefined;
    kv.delete(key.tokens);
    await auth(provider((url) => (target = url)), { serverUrl: env.corosUrl });
    if (!target) throw new Error('COROS did not return a sign-in page.');
    return target.toString();
  },

  async finishAuth(params) {
    const expected = kv.get<string>(key.state);
    kv.delete(key.state);
    if (!expected || params.get('state') !== expected) throw new Error('COROS sign-in expired. Start again.');
    const code = params.get('code');
    if (!code) throw new Error('COROS access was not granted.');
    await auth(provider(() => {}), { serverUrl: env.corosUrl, authorizationCode: code });
    kv.delete(key.verifier);
  },

  async sync(since) {
    const client = new Client({ name: 'fitness-dashboard', version: '0.1.0' });
    const expired = () => { throw new Error('COROS sign-in expired. Reconnect it on the Sources page.'); };
    await client.connect(new StreamableHTTPClientTransport(new URL(env.corosUrl), { authProvider: provider(expired) }));
    try {
      const read = limit(4, async (tool: ReadTool, args: Record<string, unknown>) => {
        const response = await client.callTool({ name: tool, arguments: args });
        const text = (response.content as { type: string; text?: string }[]).map((part) => part.text ?? '').join('\n');
        if (response.isError) throw new Error(`COROS could not run ${tool}.`);
        return text.startsWith('"') ? (JSON.parse(text) as string) : text; // the report arrives as a quoted string
      });
      const today = localDay(new Date());
      const all = (tool: ReadTool, days: number, parse: (text: string) => Sample[], from = since, extra = {}) =>
        chunks(from, today, days).map(async (range) => parse(await read(tool, { ...range, ...extra })));
      const yearAgo = addDays(today, -364); // EvoLab history stops at a year

      const [records, current, hrvNow, loadNow, recoveryNow, ...history] = await Promise.all([
        read('querySportRecords', { ...chunks(since, today, 1000)[0], limit: 2000 }),
        read('queryEvoLab', { section: 'overview' }),
        read('querySleepHrv', chunks(addDays(today, -6), today, 7)[0]!),
        read('queryEvoLab', { section: 'trainingLoad' }),
        read('queryEvoLab', { section: 'recovery' }),
        ...all('querySleepOverview', 100, parseSleep),
        ...all('queryDailyHealthData', 100, parseDaily),
        ...all('querySleepHrv', 90, parseHrv),
        ...all('queryEvoLab', 365, parseFitness, yearAgo, { section: 'overview' }),
        ...all('queryEvoLab', 365, parseRecovery, yearAgo, { section: 'recovery' }),
      ]);

      // Load and climb are only in each workout's own report. Finished workouts don't change, so keep what was read before.
      const workouts = parseWorkouts(records);
      const saved = kv.get<Record<string, WorkoutDetail>>(key.details) ?? {};
      const recent = addDays(today, -3);
      const details = Object.fromEntries(await Promise.all(workouts.map(async (w) => {
        const known = saved[w.id];
        return [w.id, known && w.date < recent ? known : parseDetail(await read('queryActivitySummary', { labelId: w.id, sportType: w.sportType }))] as const;
      })));
      kv.set(key.details, details);
      const detailed: Workout[] = workouts.map((w) => ({ ...w, load: details[w.id]?.load ?? undefined, elevationM: details[w.id]?.elevation ?? undefined }));

      const samples = [...history.flat(), ...dailyTotals(detailed, today), ...parsePredictions(current, today)];
      if (!samples.length) return { samples, activities: [], note: 'COROS answered, but nothing in it could be read. Its report format may have changed.' };
      const labels = { hrv: parseHrvLabel(hrvNow), training_load: parseLoadLabel(loadNow), recovery: parseRecoveryLabel(recoveryNow, today) };
      return { samples, activities: detailed.map(toActivity), labels };
    } finally {
      await client.close();
    }
  },

  async disconnect() {
    kv.delete(...Object.values(key));
  },
};
