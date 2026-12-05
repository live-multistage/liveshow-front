import { describe, it, expect, vi, afterEach } from 'vitest';
import { refreshAccessToken, RefreshFailedError } from './refresh-access-token';
import { tokenStore } from './token-store';

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

describe('refreshAccessToken (single-flight)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    tokenStore.clear();
  });

  // The backend rotates the refresh token on every use and revokes the session
  // when the old one is replayed, so two parallel refreshes kill the session.
  it('shares one request between concurrent callers', async () => {
    let resolveFetch!: (r: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () => new Promise<Response>((resolve) => { resolveFetch = resolve; }),
    );

    const first = refreshAccessToken();
    const second = refreshAccessToken();
    resolveFetch(jsonResponse(200, { accessToken: 'new-token' }));

    await expect(Promise.all([first, second])).resolves.toEqual(['new-token', 'new-token']);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(tokenStore.get()).toBe('new-token');
  });

  it('starts a fresh request once the previous one settled', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse(200, { accessToken: 'a' }))
      .mockResolvedValueOnce(jsonResponse(200, { accessToken: 'b' }));

    await expect(refreshAccessToken()).resolves.toBe('a');
    await expect(refreshAccessToken()).resolves.toBe('b');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('marks a 401 as a dead session', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(401, {}));
    const error = await refreshAccessToken().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RefreshFailedError);
    expect((error as RefreshFailedError).sessionExpired).toBe(true);
  });

  it('marks a 5xx or network failure as transient', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse(503, {}))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const serverError = await refreshAccessToken().catch((e: unknown) => e);
    const networkError = await refreshAccessToken().catch((e: unknown) => e);
    expect((serverError as RefreshFailedError).sessionExpired).toBe(false);
    expect((networkError as RefreshFailedError).sessionExpired).toBe(false);
  });
});
