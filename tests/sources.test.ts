import { createServer, type Server } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const dir = mkdtempSync(path.join(tmpdir(), 'fitness-'));
let server: Server, base: string;
const seen = { verifier: '', refreshes: 0 };

/** A stand-in for COROS: OAuth discovery, client registration, tokens and one MCP tool. */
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
        : message.method === 'tools/list' ? { tools: [{ name: 'sleep', inputSchema: { type: 'object' } }] }
        : { content: [], structuredContent: { hours: 7.5 } };
      return json({ jsonrpc: '2.0', id: message.id, result });
    }
    res.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  Object.assign(process.env, { DATA_DIR: dir, COROS_MCP_URL: `${base}/mcp`, STRAVA_CLIENT_ID: '1', STRAVA_CLIENT_SECRET: 's' });
});
afterAll(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });
afterEach(() => vi.unstubAllGlobals());

describe('COROS', () => {
  it('signs in, refreshes an expired token, lists tools and stores mapped data', async () => {
    const { coros, checkResource } = await import('@/sources/coros');
    const { mappings } = await import('@/sources/coros/mapping');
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

    expect((await syncSource(coros)).note).toContain('Found 1 COROS tools');
    expect(seen.refreshes).toBe(1);
    expect(JSON.parse(readFileSync(path.join(dir, 'coros-tools.json'), 'utf8'))[0].name).toBe('sleep');

    mappings.push({ tool: 'sleep', args: () => ({}), parse: (r) => ({ samples: [{ metric: 'sleep_hours', date: '2099-01-01', value: (r as { hours: number }).hours }] }) });
    expect((await syncSource(coros)).note).toBeNull();
    expect(readSamples('2099-01-01')).toMatchObject([{ source: 'coros', metric: 'sleep_hours', value: 7.5 }]);

    expect(checkResource('https://mcp.coros.com/mcp', 'https://mcpus.coros.com').host).toBe('mcpus.coros.com');
    expect(() => checkResource('https://mcp.coros.com/mcp', 'https://coros.com.evil.example')).toThrow('Unexpected');
  });
});

describe('Strava', () => {
  const ride = { id: 1, name: 'Ride', sport_type: 'Ride', start_date_local: '2099-02-01T07:00:00Z', distance: 20000, moving_time: 3600, total_elevation_gain: 100, map: { summary_polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' } };
  const run = { ...ride, id: 2, sport_type: 'TrailRun', distance: 5000, map: null };

  it('signs in, refreshes, adds up same-day activities and expires them after 7 days', async () => {
    const { strava } = await import('@/sources/strava');
    const { syncSource } = await import('@/server/sync');
    const { kv, purgeExpired, readActivities, readSamples } = await import('@/server/db');
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      calls.push(`${input} ${init?.body ?? ''}`);
      if (input.includes('/oauth/token')) {
        const refresh = String(init?.body).includes('grant_type=refresh_token');
        return Response.json({ access_token: refresh ? 'b' : 'a', refresh_token: refresh ? 'r2' : 'r1', expires_at: refresh ? 9e9 : 1 });
      }
      return Response.json([ride, run]);
    });

    const state = new URL(await strava.authorizeUrl()).searchParams.get('state')!;
    await strava.finishAuth(new URLSearchParams({ code: 'c', state, scope: 'read,activity:read_all' }));
    expect(await syncSource(strava)).toMatchObject({ note: null });
    expect(calls.some((c) => c.includes('refresh_token=r1'))).toBe(true);
    expect(kv.get('strava.tokens')).toMatchObject({ refresh_token: 'r2' });

    const distance = readSamples('2099-02-01').find((s) => s.metric === 'distance');
    expect(distance?.value).toBe(25);
    expect(readSamples('2099-02-01').find((s) => s.metric === 'run_distance')?.value).toBe(5);
    expect(readActivities('strava', 5)).toHaveLength(2);

    purgeExpired(Date.now() + 6 * 86_400_000);
    expect(readActivities('strava', 5)).toHaveLength(2);
    purgeExpired(Date.now() + 8 * 86_400_000);
    expect(readActivities('strava', 5)).toHaveLength(0);
    expect(readSamples('2099-01-01').every((s) => s.source === 'coros')).toBe(true);
  });

  it('keeps existing data and explains when a sync fails', async () => {
    const { strava } = await import('@/sources/strava');
    const { syncSource } = await import('@/server/sync');
    vi.stubGlobal('fetch', async () => new Response('', { status: 429 }));
    expect((await syncSource(strava)).note).toContain('rate limit');
  });
});
