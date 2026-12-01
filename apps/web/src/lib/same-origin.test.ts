import { describe, expect, it } from 'vitest';
import { isSameOriginRequest } from './same-origin';

const url = 'https://orderrite-apps.vercel.app/logout';
const check = (headers: Record<string, string>) => isSameOriginRequest(new Headers(headers), url);

describe('isSameOriginRequest', () => {
  it('accepts requests from our own pages', () => {
    expect(check({ 'sec-fetch-site': 'same-origin' })).toBe(true);
    expect(check({ origin: 'https://orderrite-apps.vercel.app' })).toBe(true);
  });

  it('refuses requests from other websites', () => {
    expect(check({ 'sec-fetch-site': 'cross-site' })).toBe(false);
    expect(check({ 'sec-fetch-site': 'same-site' })).toBe(false);
    expect(check({ origin: 'https://evil.example' })).toBe(false);
    // Sec-Fetch-Site wins over a matching Origin.
    expect(check({ 'sec-fetch-site': 'cross-site', origin: 'https://orderrite-apps.vercel.app' })).toBe(false);
  });

  it('refuses when the browser says nothing about where the request came from', () => {
    expect(check({})).toBe(false);
  });
});
