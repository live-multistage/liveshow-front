import { describe, expect, it, vi } from 'vitest';

// exp in the past: forces the refresh-token exchange.
const EXPIRED_JWT = `x.${Buffer.from(JSON.stringify({ exp: 1 })).toString('base64url')}.y`;

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) }),
}));

import { GET } from './route';

describe('GET /api/auth/session', () => {
  it('answers an anonymous visitor with 200 so the browser logs no console error', async () => {
    cookieJar.clear();
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ authenticated: false });
  });

  it('keeps the cookies when the refresh exchange fails with a 5xx', async () => {
    cookieJar.clear();
    cookieJar.set('access_token', EXPIRED_JWT);
    cookieJar.set('refresh_token', 'rt');
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 502 }));
    try {
      const res = await GET();
      expect(res.status).toBe(503);
      expect(res.cookies.get('refresh_token')).toBeUndefined();
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
