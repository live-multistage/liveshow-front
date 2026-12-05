import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { setAuthCookies, clearAuthCookies } from '../_cookies';
import { refreshUpstream } from '../_refresh-upstream';
import { isTokenExpired, getTokenRememberMe } from '@/lib/auth/jwt.server';

// "No session" is the normal answer for an anonymous visitor, not an error —
// a 401 here logged a console error on every public page (Lighthouse
// errors-in-console). Callers read `authenticated` instead of the status.
function anonymous() {
  return NextResponse.json({ authenticated: false });
}

export async function GET() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('access_token')?.value;
  const refreshToken = cookieStore.get('refresh_token')?.value;

  if (!accessToken) return anonymous();

  if (!isTokenExpired(accessToken)) {
    return NextResponse.json({ accessToken, authenticated: true });
  }

  if (!refreshToken) {
    const response = anonymous();
    clearAuthCookies(response);
    return response;
  }

  const result = await refreshUpstream(refreshToken);

  if (result.kind === 'rejected') {
    const response = anonymous();
    clearAuthCookies(response);
    return response;
  }

  // Cookies stay: the session may well be alive, the API just didn't answer.
  if (result.kind === 'unavailable') {
    return NextResponse.json({ authenticated: false }, { status: 503 });
  }

  const response = NextResponse.json({ accessToken: result.accessToken, authenticated: true });
  setAuthCookies(response, result.accessToken, result.refreshToken, getTokenRememberMe(result.refreshToken));
  return response;
}
