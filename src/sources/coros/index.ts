import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { auth, type OAuthClientProvider } from '@modelcontextprotocol/sdk/client/auth.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { OAuthClientInformationMixed, OAuthTokens } from '@modelcontextprotocol/sdk/shared/auth.js';
import { localDay } from '@/core/dates';
import { kv } from '@/server/db';
import { env } from '@/server/env';
import type { DataSource, SyncResult } from '../types';
import { mappings } from './mapping';

const key = { client: 'coros.client', tokens: 'coros.tokens', verifier: 'coros.verifier', state: 'coros.state' };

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
  configured: () => true,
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
      const { tools } = await client.listTools();
      // Descriptions of the tools only, no personal data.
      await writeFile(path.join(env.dataDir, 'coros-tools.json'), JSON.stringify(tools, null, 2), { mode: 0o600 });
      const result: SyncResult = { samples: [], activities: [] };
      if (!mappings.length) result.note = `Connected. Found ${tools.length} COROS tools; they still need mapping to metrics.`;
      const today = localDay(new Date());
      for (const mapping of mappings) {
        const response = await client.callTool({ name: mapping.tool, arguments: mapping.args({ since, today }) });
        if (response.isError) throw new Error(`COROS could not run "${mapping.tool}".`);
        const parsed = mapping.parse(response.structuredContent ?? response.content);
        result.samples.push(...(parsed.samples ?? []));
        result.activities.push(...(parsed.activities ?? []));
      }
      return result;
    } finally {
      await client.close();
    }
  },

  async disconnect() {
    kv.delete(...Object.values(key));
  },
};
