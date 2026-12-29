import path from 'node:path';

export const env = {
  appUrl: (process.env.APP_URL || 'http://localhost:3210').replace(/\/$/, ''),
  dataDir: process.env.DATA_DIR || path.join(process.cwd(), 'data'),
  strava: {
    clientId: process.env.STRAVA_CLIENT_ID ?? '',
    clientSecret: process.env.STRAVA_CLIENT_SECRET ?? '',
    apiBase: (process.env.STRAVA_API_BASE || 'https://www.strava.com/api/v3').replace(/\/$/, ''),
  },
  corosUrl: process.env.COROS_MCP_URL || 'https://mcp.coros.com/mcp',
};
