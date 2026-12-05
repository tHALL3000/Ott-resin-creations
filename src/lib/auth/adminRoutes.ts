/**
 * Admin route constants and helpers that are safe to use in the browser.
 * (Session signing and credential checks live in adminAuth.ts, server-side.)
 */

export const LOGIN_PATH = '/admin/login'
export const DASHBOARD_PATH = '/admin/dashboard'

export function normalizePath(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

/**
 * Only allow redirects back into the admin area after login, so the `next`
 * parameter can't be used to bounce someone to another site.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/admin') || next.startsWith('//')) return DASHBOARD_PATH
  if (normalizePath(next.split('?')[0]) === LOGIN_PATH) return DASHBOARD_PATH
  return next
}
