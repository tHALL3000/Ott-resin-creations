/**
 * Admin authentication: a login page plus a signed session cookie.
 *
 * Credentials come from the ADMIN_USER and ADMIN_PASSWORD environment
 * variables. If either is missing, admin access is denied for everyone
 * (fail closed) so a missed hosting setting can never expose the admin.
 *
 * Session cookies are HMAC-signed with a key derived from the admin
 * credentials, so changing ADMIN_PASSWORD signs out every device.
 *
 * Uses only Web-standard APIs (TextEncoder, btoa/atob, crypto.subtle) so it
 * runs in Node, Edge and serverless runtimes alike.
 */

export const SESSION_COOKIE = 'hdk_admin_session'
/** "Keep me signed in on this device" */
export const REMEMBER_ME_SECONDS = 60 * 60 * 24 * 30
/** Default session length when "keep me signed in" is not ticked */
export const SHORT_SESSION_SECONDS = 60 * 60 * 12

import { LOGIN_PATH, normalizePath } from './adminRoutes'

export { DASHBOARD_PATH, LOGIN_PATH, normalizePath, safeNextPath } from './adminRoutes'

/** Methods that only read data and are safe to leave public. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Endpoints that accept writes but must stay public. */
const PUBLIC_WRITE_PATHS = new Set([
  '/api/cart/submit-inquiry',
  '/api/contact/submit',
  '/api/custom-order/submit',
  '/api/admin/login',
  '/api/admin/logout',
])

type Env = Record<string, string | undefined>

export interface Credentials {
  user: string
  pass: string
}

interface SessionPayload {
  u: string
  exp: number
}

// ---------------------------------------------------------------------------
// Route policy
// ---------------------------------------------------------------------------

function isUnder(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

/**
 * Does this request need an admin session?
 * - Every /admin page except the login page
 * - Every /api/seed-categories request (setup tool, never public)
 * - Every non-read /api request except customer forms and login/logout
 */
export function requiresAdmin(pathname: string, method: string): boolean {
  const path = normalizePath(pathname)

  if (path === LOGIN_PATH) return false
  if (isUnder(path, '/admin')) return true
  if (isUnder(path, '/api/seed-categories')) return true

  if (isUnder(path, '/api')) {
    if (SAFE_METHODS.has(method.toUpperCase())) return false
    return !PUBLIC_WRITE_PATHS.has(path)
  }

  return false
}

// ---------------------------------------------------------------------------
// Credentials
// ---------------------------------------------------------------------------

/** Returns the configured credentials, or null when admin access is not configured. */
export function getAdminCredentials(env: Env = process.env): Credentials | null {
  const user = env.ADMIN_USER
  const pass = env.ADMIN_PASSWORD
  if (!user || !pass) return null
  return { user, pass }
}

export function isAdminConfigured(env: Env = process.env): boolean {
  return getAdminCredentials(env) !== null
}

const encoder = new TextEncoder()

async function sha256(value: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
}

/**
 * Constant-time string comparison. Both inputs are hashed first so the
 * comparison always runs over equal-length buffers and leaks neither
 * content nor length through timing.
 */
export async function timingSafeEqual(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256(a), sha256(b)])
  let diff = 0
  for (let i = 0; i < hashA.length; i++) diff |= hashA[i] ^ hashB[i]
  return diff === 0
}

/** True only when admin access is configured and both fields match. */
export async function checkCredentials(user: string, pass: string, env: Env = process.env): Promise<boolean> {
  const expected = getAdminCredentials(env)
  if (!expected) return false
  // Compare both fields every time so timing doesn't reveal which one failed.
  const [userOk, passOk] = await Promise.all([
    timingSafeEqual(user, expected.user),
    timingSafeEqual(pass, expected.pass),
  ])
  return userOk && passOk
}

// ---------------------------------------------------------------------------
// Session tokens: base64url(payload) + "." + base64url(HMAC-SHA256(payload))
// ---------------------------------------------------------------------------

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlDecode(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

async function signingKey(credentials: Credentials): Promise<CryptoKey> {
  const material = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(`hdk-admin-session-v1\u0000${credentials.user}\u0000${credentials.pass}`)
  )
  return crypto.subtle.importKey('raw', material, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
}

async function sign(payload: string, credentials: Credentials): Promise<string> {
  const key = await signingKey(credentials)
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(payload))
  return base64UrlEncode(new Uint8Array(signature))
}

/** Creates a signed session token. Returns null when admin access is not configured. */
export async function createSessionToken(
  ttlSeconds: number,
  env: Env = process.env,
  now: number = Date.now()
): Promise<string | null> {
  const credentials = getAdminCredentials(env)
  if (!credentials) return null

  const payload: SessionPayload = { u: credentials.user, exp: Math.floor(now / 1000) + ttlSeconds }
  const encodedPayload = base64UrlEncode(encoder.encode(JSON.stringify(payload)))
  return `${encodedPayload}.${await sign(encodedPayload, credentials)}`
}

/** True when the token was signed with the current credentials and has not expired. */
export async function verifySessionToken(
  token: string | null | undefined,
  env: Env = process.env,
  now: number = Date.now()
): Promise<boolean> {
  const credentials = getAdminCredentials(env)
  if (!credentials || !token) return false

  const [encodedPayload, signature, extra] = token.split('.')
  if (!encodedPayload || !signature || extra !== undefined) return false

  const expected = await sign(encodedPayload, credentials)
  if (!(await timingSafeEqual(signature, expected))) return false

  try {
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(encodedPayload))) as SessionPayload
    return payload.u === credentials.user && typeof payload.exp === 'number' && payload.exp > Math.floor(now / 1000)
  } catch {
    return false
  }
}

/** Reads a cookie value from a raw Cookie header. */
export function readCookie(headers: Headers, name: string): string | null {
  const header = headers.get('cookie')
  if (!header) return null
  for (const part of header.split(';')) {
    const separator = part.indexOf('=')
    if (separator < 0) continue
    if (part.slice(0, separator).trim() === name) {
      const value = part.slice(separator + 1).trim()
      try {
        return decodeURIComponent(value)
      } catch {
        return value
      }
    }
  }
  return null
}

/** True when the request carries a valid admin session cookie. */
export async function isAuthorizedAdmin(headers: Headers, env: Env = process.env): Promise<boolean> {
  return verifySessionToken(readCookie(headers, SESSION_COOKIE), env)
}

// ---------------------------------------------------------------------------
// Cookie options and responses
// ---------------------------------------------------------------------------

/** Cookie settings for a new session. `remember` controls whether it survives closing the browser. */
export function sessionCookieOptions(remember: boolean, env: Env = process.env) {
  return {
    httpOnly: true,
    // Browsers drop Secure cookies on plain-http localhost, so only require it in production.
    secure: env.NODE_ENV === 'production',
    // Lax keeps the cookie off cross-site POST/PUT/PATCH/DELETE requests (CSRF protection).
    sameSite: 'lax' as const,
    path: '/',
    ...(remember ? { maxAge: REMEMBER_ME_SECONDS } : {}),
  }
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
}

/**
 * JSON response for a rejected API request.
 * 401 when admin access is configured, 503 when it isn't.
 */
export function unauthorizedResponse(env: Env = process.env): Response {
  const configured = isAdminConfigured(env)
  return Response.json(
    { error: configured ? 'Not signed in.' : 'Admin access is not configured.' },
    { status: configured ? 401 : 503, headers: NO_STORE_HEADERS }
  )
}

/**
 * Route-handler guard (defense in depth alongside src/proxy.ts).
 * Returns a response to send back when the request is not authorized, or null to continue.
 *
 *   const denied = await requireAdmin(request)
 *   if (denied) return denied
 */
export async function requireAdmin(request: Request, env: Env = process.env): Promise<Response | null> {
  return (await isAuthorizedAdmin(request.headers, env)) ? null : unauthorizedResponse(env)
}
