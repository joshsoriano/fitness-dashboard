import path from 'node:path';

export const env = {
  appUrl: (process.env.APP_URL || 'http://localhost:3210').replace(/\/$/, ''),
  dataDir: process.env.DATA_DIR || path.join(process.cwd(), 'data'),
  corosUrl: process.env.COROS_MCP_URL || 'https://mcp.coros.com/mcp',
};
