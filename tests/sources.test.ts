import { localDay } from '@/core/dates';
import { createServer, type Server } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({})); // the real one refuses to load outside a server component

const dir = mkdtempSync(path.join(tmpdir(), 'fitness-'));
let server: Server, base: string;
const seen = { verifier: '', refreshes: 0, tools: [] as string[] };
const today = localDay(new Date());

/** Made-up COROS reports: one 10 km run today. */
function report(tool: string, args: { section?: string; startDate?: string }): string {
  seen.tools.push(tool);
  if (tool === 'querySportRecords') return `1. Outdoor Run — ${today}\n   Duration: 50:00 | Distance: 10.00 km\n   LabelId: 1 | SportType: 100`;
  if (tool === 'queryActivitySummary') return 'Elevation Gain / Loss: 50 m / 50 m\nTraining Load: 80';
  if (tool === 'querySleepOverview') return `${today}\nSleep Score: 80\nMain Sleep (asleep): 7h 30min`;
  if (tool === 'queryEvoLab' && args.section === 'trainingLoad') return `${today}\nComment: Maintaining`;
  if (tool === 'queryEvoLab' && args.section === 'recovery') return 'Level: Fresh';
  if (tool === 'queryEvoLab' && !args.startDate) return '5 km Prediction: 25:00';
  return 'No data';
}

/** A stand-in for COROS: OAuth discovery, client registration, tokens and its reports. */
beforeAll(async () => {
  server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const json = (value: unknown, status = 200, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(value)); };
    const url = new URL(req.url!, base);
    if (url.pathname.startsWith('/.well-known/oauth-protected-resource')) return json({ resource: base, authorization_servers: [base] });
    if (url.pathname.startsWith('/.well-known/')) {
      return json({
        issuer: base, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, registration_endpoint: `${base}/register`,
        response_types_supported: ['code'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'],
      });
    }
    if (url.pathname === '/register') return json({ ...JSON.parse(body), client_id: 'client-1' }, 201);
    if (url.pathname === '/token') {
      const form = new URLSearchParams(body);
      if (form.get('grant_type') === 'refresh_token') { seen.refreshes++; return json({ access_token: 'fresh', token_type: 'Bearer' }); }
      seen.verifier = form.get('code_verifier') ?? '';
      return json({ access_token: 'stale', refresh_token: 'refresh-1', token_type: 'Bearer' });
    }
    if (url.pathname === '/mcp') {
      if (req.headers.authorization !== 'Bearer fresh') return json({}, 401, { 'WWW-Authenticate': `Bearer resource_metadata="${base}/.well-known/oauth-protected-resource"` });
      if (req.method !== 'POST') return res.writeHead(405).end();
      const message = JSON.parse(body);
      if (message.id === undefined) return res.writeHead(202).end();
      const result = message.method === 'initialize'
        ? { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'fake', version: '1' } }
        : { content: [{ type: 'text', text: JSON.stringify(report(message.params.name, message.params.arguments)) }] };
      return json({ jsonrpc: '2.0', id: message.id, result });
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  Object.assign(process.env, { DATA_DIR: dir, COROS_MCP_URL: `${base}/mcp` });
});
afterAll(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });
afterEach(() => vi.unstubAllGlobals());

describe('COROS', () => {
  it('signs in, refreshes an expired token and stores every report', async () => {
    const { coros, checkResource } = await import('@/sources/coros');
    const { syncSource } = await import('@/server/sync');
    const { readSamples } = await import('@/server/db');

    const url = new URL(await coros.authorizeUrl());
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:3210/api/connect/coros/callback');
    const state = url.searchParams.get('state')!;
    await expect(coros.finishAuth(new URLSearchParams({ code: 'c', state: 'forged' }))).rejects.toThrow('expired');

    const again = new URL(await coros.authorizeUrl()).searchParams.get('state')!;
    expect(again).not.toBe(state);
    await coros.finishAuth(new URLSearchParams({ code: 'c', state: again }));
    expect(seen.verifier).not.toBe('');
    expect(coros.connected()).toBe(true);

    expect((await syncSource(coros)).note).toBeNull();
    expect(seen.refreshes).toBe(1);
    const got = Object.fromEntries(readSamples(today).map((s) => [s.metric, s.value]));
    expect(got).toMatchObject({ run_distance: 10, workouts: 1, training_load: 80, elevation: 50, sleep_hours: 7.5, sleep_score: 80, race_5k: 1500 });
    const { snapshot } = await import('@/server/snapshot');
    // Recovery has a label but no value here, so the label is left out.
    expect(snapshot().labels).toEqual({ training_load: { date: today, text: 'Maintaining' } });
    expect(seen.tools.every((tool) => tool.startsWith('query'))).toBe(true);

    expect(checkResource('https://mcp.coros.com/mcp', 'https://mcpus.coros.com').host).toBe('mcpus.coros.com');
    expect(() => checkResource('https://mcp.coros.com/mcp', 'https://coros.com.evil.example')).toThrow('Unexpected');
  });

  it('adds race predictions to their history instead of replacing it', async () => {
    const { replaceSourceData, readSamples } = await import('@/server/db');
    const put = (date: string, value: number) => replaceSourceData('coros', '2000-01-01', { samples: [{ metric: 'race_5k', date, value }, { metric: 'steps', date, value: 1 }], activities: [] }, ['race_5k']);
    put('2001-01-01', 1500);
    put('2001-01-02', 1490);
    const dates = (metric: string) => readSamples('2000-01-01').filter((s) => s.metric === metric && s.date < '2002').map((s) => s.date);
    expect(dates('race_5k')).toEqual(['2001-01-01', '2001-01-02']);
    expect(dates('steps')).toEqual(['2001-01-02']);
  });

  it('keeps existing data and explains when a sync fails', async () => {
    const { coros } = await import('@/sources/coros');
    const { syncSource } = await import('@/server/sync');
    const { readSamples } = await import('@/server/db');
    const before = readSamples(today);
    expect(before.length).toBeGreaterThan(0);
    vi.stubGlobal('fetch', async () => { throw new Error('COROS is unreachable'); });
    expect((await syncSource(coros)).note).toContain('unreachable');
    expect(readSamples(today)).toEqual(before);
  });
});
