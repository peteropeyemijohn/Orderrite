import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCESS_COOKIE, REFRESH_COOKIE } from '@/lib/session';

const callApi = vi.fn(() => Promise.resolve({ ok: true as const, data: undefined }));
vi.mock('@/lib/api-server', () => ({ callApi }));
const { GET, POST } = await import('./route');

const base = 'https://orderrite-apps.vercel.app';
const signedIn = `${ACCESS_COOKIE}=access-token; ${REFRESH_COOKIE}=refresh-token`;

function request(method: 'GET' | 'POST', headers: Record<string, string> = {}) {
  return new NextRequest(`${base}/logout`, { method, headers: { cookie: signedIn, ...headers } });
}

/** Cookies the response removes (set to empty and already expired). */
function clearedCookies(response: Response) {
  return response.headers
    .getSetCookie()
    .filter((c) => /Expires=Thu, 01 Jan 1970|Max-Age=0/i.test(c))
    .map((c) => c.split('=')[0]);
}

describe('/logout', () => {
  beforeEach(() => callApi.mockClear());

  it('POST from our own page: ends the session, clears both cookies, full redirect to /login', async () => {
    const response = await POST(request('POST', { 'sec-fetch-site': 'same-origin' }));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(`${base}/login`);
    expect(callApi).toHaveBeenCalledWith('/auth/logout', { method: 'POST', body: { refreshToken: 'refresh-token' } });
    expect(clearedCookies(response).sort()).toEqual([ACCESS_COOKIE, REFRESH_COOKIE].sort());
  });

  it('POST without a session still goes to /login', async () => {
    const response = await POST(new NextRequest(`${base}/logout`, { method: 'POST', headers: { 'sec-fetch-site': 'same-origin' } }));
    expect(response.status).toBe(303);
    expect(callApi).not.toHaveBeenCalled();
  });

  it('POST from another website: refused, nobody is logged out', async () => {
    const response = await POST(request('POST', { 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' }));
    expect(response.status).toBe(403);
    expect(callApi).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('GET (link, prefetch, pasted address) logs nobody out: it only goes to /login', async () => {
    const response = GET(request('GET', { 'sec-fetch-site': 'same-origin' }));
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(`${base}/login`);
    expect(callApi).not.toHaveBeenCalled();
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});
