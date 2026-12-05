import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

const cookieJar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined) }),
}));

import { POST } from './route';

describe('POST /api/auth/refresh', () => {
  beforeEach(() => {
    cookieJar.clear();
    cookieJar.set('refresh_token', 'rt');
  });
  afterEach(() => vi.restoreAllMocks());

  it('clears the auth cookies when the API rejects the refresh token (401)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
    const res = await POST();
    expect(res.status).toBe(401);
    expect(res.cookies.get('refresh_token')?.value).toBe('');
  });

  // A 5xx/timeout says nothing about the session: wiping the cookies there
  // logged users out of every tab on a transient API hiccup.
  it('keeps the cookies when the API fails with a 5xx', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
    const res = await POST();
    expect(res.status).toBe(503);
    expect(res.cookies.get('refresh_token')).toBeUndefined();
    expect(res.cookies.get('access_token')).toBeUndefined();
  });

  it('keeps the cookies when the API is unreachable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
    const res = await POST();
    expect(res.status).toBe(503);
    expect(res.cookies.get('refresh_token')).toBeUndefined();
  });
});
