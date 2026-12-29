import { disconnectSource, syncSource } from '@/server/sync';
import { env } from '@/server/env';
import { kv } from '@/server/db';
import { findSource } from '@/sources';

/** Handles the buttons on the Sources page: connect, sync and disconnect. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await params;
  const source = findSource(id);
  if (!source) return new Response('Unknown source', { status: 404 });

  let target = `${env.appUrl}/sources`;
  if (action === 'connect') {
    try {
      if (!source.configured()) throw new Error(`Add your ${source.name} keys to .env.local first.`);
      target = await source.authorizeUrl();
    } catch (error) {
      kv.set(`sync.${source.id}`, { at: null, note: error instanceof Error ? error.message : 'Could not start sign-in.' });
    }
  } else if (action === 'sync') await syncSource(source);
  else if (action === 'disconnect') await disconnectSource(source);
  else return new Response('Unknown action', { status: 404 });
  return Response.redirect(target, 303);
}
