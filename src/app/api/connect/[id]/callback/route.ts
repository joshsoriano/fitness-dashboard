import { kv } from '@/server/db';
import { env } from '@/server/env';
import { syncSource } from '@/server/sync';
import { findSource } from '@/sources';

/** Where a provider sends the browser after sign-in. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const source = findSource((await params).id);
  if (!source) return new Response('Unknown source', { status: 404 });
  try {
    await source.finishAuth(new URL(request.url).searchParams);
    await syncSource(source);
  } catch (error) {
    kv.set(`sync.${source.id}`, { at: null, note: error instanceof Error ? error.message : 'Sign-in failed.' });
  }
  return Response.redirect(`${env.appUrl}/sources`, 303);
}
