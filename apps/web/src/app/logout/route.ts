import { NextResponse, type NextRequest } from 'next/server';
import { callApi } from '@/lib/api-server';
import { isSameOriginRequest } from '@/lib/same-origin';
import { REFRESH_COOKIE, clearSessionCookies } from '@/lib/session';

/**
 * Logging out is a plain form post to this route, answered with a normal
 * redirect, so the browser does a FULL page load of /login. That throws away
 * everything the page remembered: Next.js keeps visited pages alive but hidden
 * (`cacheComponents`), and the old login form would otherwise come back on the
 * "Enter the code" step with the previous number and code.
 *
 * Only POST logs out. A GET (a link, a prefetch, a pasted address) changes
 * nothing and just goes to /login.
 */
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request.headers, request.url)) {
    return new NextResponse(null, { status: 403 });
  }
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refreshToken) await callApi('/auth/logout', { method: 'POST', body: { refreshToken } });

  // 303: the browser follows it with a GET, so the post isn't repeated.
  const response = NextResponse.redirect(new URL('/login', request.url), 303);
  clearSessionCookies(response.cookies);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL('/login', request.url), 303);
}
