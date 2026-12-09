import { API_URL } from './_cookies';

const UPSTREAM_TIMEOUT_MS = 10_000;

export type UpstreamRefreshResult =
  | { kind: 'ok'; accessToken: string; refreshToken: string }
  // 401: the API rejected the refresh token, so the session is over.
  | { kind: 'rejected' }
  // 5xx, timeout or network error: says nothing about the session.
  | { kind: 'unavailable' };

export async function refreshUpstream(refreshToken: string): Promise<UpstreamRefreshResult> {
  try {
    const upstream = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (upstream.status === 401) return { kind: 'rejected' };
    if (!upstream.ok) return { kind: 'unavailable' };
    const data = (await upstream.json()) as { accessToken: string; refreshToken: string };
    return { kind: 'ok', accessToken: data.accessToken, refreshToken: data.refreshToken };
  } catch {
    return { kind: 'unavailable' };
  }
}
