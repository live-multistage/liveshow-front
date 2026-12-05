import { tokenStore } from './token-store';

// Thrown when the silent refresh fails. `sessionExpired` separates a rejected
// refresh token (401: the session is gone, log out) from a transient failure
// (5xx, timeout, network: keep the session, the next attempt may work).
export class RefreshFailedError extends Error {
  constructor(readonly sessionExpired = true) {
    super('refresh_failed');
    this.name = 'RefreshFailedError';
  }
}

let inFlight: Promise<string> | null = null;

async function requestNewAccessToken(): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/auth/refresh', { method: 'POST' });
  } catch {
    throw new RefreshFailedError(false);
  }
  if (!res.ok) throw new RefreshFailedError(res.status === 401);
  const data = (await res.json()) as { accessToken: string };
  tokenStore.set(data.accessToken);
  return data.accessToken;
}

// The only browser-side caller of /api/auth/refresh. The API rotates the
// refresh token on every use and revokes the whole session when a rotated one
// is replayed, so concurrent refreshes (axios interceptor, notification SSE,
// chat, tracking stream) must share one request instead of racing.
export function refreshAccessToken(): Promise<string> {
  inFlight ??= requestNewAccessToken().finally(() => {
    inFlight = null;
  });
  return inFlight;
}
