import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { setAuthCookies, clearAuthCookies } from '../_cookies';
import { refreshUpstream } from '../_refresh-upstream';
import { getTokenRememberMe } from '@/lib/auth/jwt.server';

export async function POST() {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get('refresh_token')?.value;

  if (!refreshToken) {
    return NextResponse.json({ error: 'No refresh token' }, { status: 401 });
  }

  const result = await refreshUpstream(refreshToken);

  if (result.kind === 'rejected') {
    const response = NextResponse.json({ error: 'Refresh failed' }, { status: 401 });
    clearAuthCookies(response);
    return response;
  }

  // Cookies stay: a transient API failure must not log the user out.
  if (result.kind === 'unavailable') {
    return NextResponse.json({ error: 'Refresh unavailable' }, { status: 503 });
  }

  const response = NextResponse.json({ accessToken: result.accessToken });
  setAuthCookies(response, result.accessToken, result.refreshToken, getTokenRememberMe(result.refreshToken));
  return response;
}
