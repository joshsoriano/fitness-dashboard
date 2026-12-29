import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/server/env';

/**
 * This app has no login and holds health data, so it only answers to its own
 * address and only accepts changes that come from its own pages.
 */
export function proxy(request: NextRequest) {
  const own = new URL(env.appUrl);
  if (request.headers.get('host') !== own.host) return new NextResponse('Forbidden', { status: 403 });
  const changes = request.method !== 'GET' && request.method !== 'HEAD';
  if (changes && request.headers.get('origin') !== own.origin) return new NextResponse('Forbidden', { status: 403 });
  return NextResponse.next();
}
