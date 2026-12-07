import { NextResponse, type NextRequest } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  LEGACY_SESSION_COOKIE,
  verifySessionToken,
} from '@/lib/auth/session';

function applyNoCacheHeaders(response: NextResponse): NextResponse {
  response.headers.set(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate'
  );
  response.headers.set('Pragma', 'no-cache');
  response.headers.set('Expires', '0');
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  const isLoginRoute = pathname === '/login';

  if (!session && !isLoginRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    const redirectRes = NextResponse.redirect(loginUrl);
    if (request.cookies.has(LEGACY_SESSION_COOKIE)) {
      redirectRes.cookies.delete(LEGACY_SESSION_COOKIE);
    }
    if (request.cookies.has(ADMIN_SESSION_COOKIE)) {
      redirectRes.cookies.delete(ADMIN_SESSION_COOKIE);
    }
    return applyNoCacheHeaders(redirectRes);
  }

  if (session && (isLoginRoute || pathname === '/admin')) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = '/';
    homeUrl.search = '';
    return applyNoCacheHeaders(NextResponse.redirect(homeUrl));
  }

  const nextRes = NextResponse.next();
  if (request.cookies.has(LEGACY_SESSION_COOKIE)) {
    nextRes.cookies.delete(LEGACY_SESSION_COOKIE);
  }
  return applyNoCacheHeaders(nextRes);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|json)$).*)',
  ],
};
