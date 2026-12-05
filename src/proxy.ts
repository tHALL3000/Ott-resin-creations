import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import {
  DASHBOARD_PATH,
  LOGIN_PATH,
  isAuthorizedAdmin,
  normalizePath,
  requiresAdmin,
  unauthorizedResponse,
} from '@/lib/auth/adminAuth'

function noIndex(response: NextResponse): NextResponse {
  response.headers.set('X-Robots-Tag', 'noindex, nofollow')
  response.headers.set('Cache-Control', 'no-store')
  return response
}

/**
 * Protects the admin area and every data-changing API endpoint.
 * - Admin pages without a session redirect to the login page.
 * - API writes without a session get a 401 JSON response.
 * Route handlers repeat the check (see requireAdmin) so a matcher change
 * can't silently expose them.
 */
export async function proxy(request: NextRequest) {
  const path = normalizePath(request.nextUrl.pathname)
  const isAdminPage = path === '/admin' || path.startsWith('/admin/')

  // Already signed in? Skip the login page and the bare /admin URL.
  if (isAdminPage && (path === LOGIN_PATH || path === '/admin')) {
    if (await isAuthorizedAdmin(request.headers)) {
      return noIndex(NextResponse.redirect(new URL(DASHBOARD_PATH, request.url)))
    }
    if (path === LOGIN_PATH) return noIndex(NextResponse.next())
  }

  if (!requiresAdmin(path, request.method)) {
    return NextResponse.next()
  }

  if (await isAuthorizedAdmin(request.headers)) {
    return isAdminPage ? noIndex(NextResponse.next()) : NextResponse.next()
  }

  if (isAdminPage) {
    const loginUrl = new URL(LOGIN_PATH, request.url)
    loginUrl.searchParams.set('next', `${request.nextUrl.pathname}${request.nextUrl.search}`)
    return noIndex(NextResponse.redirect(loginUrl))
  }

  return unauthorizedResponse()
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/:path*'],
}
