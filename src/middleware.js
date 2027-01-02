/**
 * Next.js Edge Middleware — Dashboard API first gate
 *
 * Defense-in-depth only. Every /api/dashboard/* handler MUST also call
 * authorizeDashboardAccess / authorizeStationOrForumAdmin / checkDashboardAuth.
 *
 * Auth paths:
 *   1. /api/dashboard/ping — always pass (handler owns 401/rate-limit)
 *   2. Valid x-dashboard-key when DASHBOARD_SECRET is set — pass
 *   3. Authorization Bearer present — pass to Node (handler verifies JWT + forum admin)
 *   4. No secret configured — pass to Node (handlers fail-closed in production)
 *   5. Secret set, no valid key, no Bearer — 401
 *
 * IMPORTANT: A Bearer header alone is NOT proof of admin. Fake Bearer must be
 * rejected in the handler via resolveModerationActor / requireUser.
 */

import { NextResponse } from 'next/server.js';
import { getDashboardSecret } from './lib/dashboard-secret.js';
import { secretsEqual } from './lib/timing-safe-equal.js';

function erosApiAllowed(pathname) {
  if (pathname === '/api/eros/test-room') return false;
  if (pathname === '/api/contact-feedback') return true;
  if (/^\/api\/eros(\/|$)/.test(pathname)) return true;
  if (/^\/api\/auth(\/|$)/.test(pathname)) return true;
  if (pathname === '/api/me' || pathname.startsWith('/api/me/')) return true;
  if (/^\/api\/turnstile(\/|$)/.test(pathname)) return true;
  if (/^\/api\/billing\/(webhook|status|create-portal-session)$/.test(pathname)) return true;
  return false;
}

export function middleware(request) {
  const { pathname } = request.nextUrl;

  if (!pathname.startsWith('/api/dashboard/')) {
    if (process.env.SITE_MODE === 'classic') {
      if (pathname === '/privacy.html') return NextResponse.rewrite(new URL('/privacy-classic.html',request.url));
      if (pathname === '/tos.html') return NextResponse.rewrite(new URL('/tos-classic.html',request.url));
      if (pathname === '/refund.html') return NextResponse.rewrite(new URL('/refund-classic.html',request.url));
      if (pathname.startsWith('/api/eros/') && pathname!=='/api/eros/cleanup') return new NextResponse(null, { status: 404 });
      return NextResponse.next();
    }
    if (/^\/dashboard(?:\/|$)/.test(pathname) && !/^\/dashboard\/(eros|users)\/?$/.test(pathname)) {
      return NextResponse.redirect(new URL('/dashboard/eros', request.url), 307);
    }
    if (pathname === '/api/cron/forum-hit-topics') return new NextResponse(null,{status:204});
    if (pathname.startsWith('/api/')) {
      if (erosApiAllowed(pathname)) return NextResponse.next();
      return NextResponse.json({ error: '此功能暫停開放' }, { status: 404 });
    }
    if (pathname === '/pricing') return NextResponse.redirect(new URL('/tos.html', request.url), 307);
    if (pathname === '/' || /^\/(dashboard|auth|login|signup|forgot-password|account)(\/|$)/.test(pathname)
      || pathname === '/privacy.html' || pathname === '/tos.html' || pathname === '/refund.html'
      || pathname === '/about.html' || pathname === '/contact.html'
      || /\.(png|jpe?g|gif|webp|svg|ico|woff2?|ttf|js|css|webmanifest)$/i.test(pathname)
      || pathname === '/robots.txt') return NextResponse.next();
    return NextResponse.redirect(new URL('/', request.url), 307);
  }

  if (pathname === '/api/dashboard/ping') {
    return NextResponse.next();
  }

  const bearer = request.headers.get('authorization');
  if (bearer?.startsWith('Bearer ')) {
    // Handler must verify JWT + forum_role === admin.
    return NextResponse.next();
  }

  const secret = getDashboardSecret();

  if (!secret) {
    // Dev bypass / production forum-admin-only: handlers own fail-closed.
    return NextResponse.next();
  }

  const provided = request.headers.get('x-dashboard-key');
  if (!provided || !secretsEqual(provided, secret)) {
    return new NextResponse(JSON.stringify({ error: 'Unauthorised.' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: '/((?!_next/static|_next/image).*)',
};
