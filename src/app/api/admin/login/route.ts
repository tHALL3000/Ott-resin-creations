import { NextRequest, NextResponse } from 'next/server'
import {
  REMEMBER_ME_SECONDS,
  SESSION_COOKIE,
  SHORT_SESSION_SECONDS,
  checkCredentials,
  createSessionToken,
  isAdminConfigured,
  sessionCookieOptions,
} from '@/lib/auth/adminAuth'

// Slow down password guessing a little. Not a full rate limiter, but it makes
// brute force against a long random password impractical.
const FAILED_LOGIN_DELAY_MS = process.env.NODE_ENV === 'test' ? 0 : 750

const noStore = { 'Cache-Control': 'no-store' }

export async function POST(request: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: 'Admin access is not configured yet. Add ADMIN_USER and ADMIN_PASSWORD in the hosting settings.' },
      { status: 503, headers: noStore }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400, headers: noStore })
  }

  const { username, password, remember } = (body ?? {}) as Record<string, unknown>
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return NextResponse.json({ error: 'Please enter your username and password.' }, { status: 400, headers: noStore })
  }

  if (!(await checkCredentials(username, password))) {
    await new Promise((resolve) => setTimeout(resolve, FAILED_LOGIN_DELAY_MS))
    return NextResponse.json(
      { error: "That username and password didn't match. Please try again." },
      { status: 401, headers: noStore }
    )
  }

  const keepSignedIn = remember === true
  const token = await createSessionToken(keepSignedIn ? REMEMBER_ME_SECONDS : SHORT_SESSION_SECONDS)
  if (!token) {
    return NextResponse.json({ error: 'Admin access is not configured.' }, { status: 503, headers: noStore })
  }

  const response = NextResponse.json({ ok: true }, { headers: noStore })
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(keepSignedIn))
  return response
}
