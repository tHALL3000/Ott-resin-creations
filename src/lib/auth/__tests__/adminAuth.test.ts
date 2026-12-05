/**
 * @jest-environment node
 */
import {
  REMEMBER_ME_SECONDS,
  SESSION_COOKIE,
  checkCredentials,
  createSessionToken,
  getAdminCredentials,
  isAuthorizedAdmin,
  readCookie,
  requireAdmin,
  requiresAdmin,
  safeNextPath,
  sessionCookieOptions,
  timingSafeEqual,
  unauthorizedResponse,
  verifySessionToken,
} from '../adminAuth'

const env = { ADMIN_USER: 'janet', ADMIN_PASSWORD: 'correct horse battery staple' }
const cookieHeaders = (token: string | null) =>
  new Headers(token ? { cookie: `other=1; ${SESSION_COOKIE}=${token}; theme=dark` } : {})

describe('requiresAdmin (route policy)', () => {
  it.each([
    ['/admin', 'GET'],
    ['/admin/', 'GET'],
    ['/admin/dashboard', 'GET'],
    ['/admin/products/edit/123', 'GET'],
    ['/api/products', 'POST'],
    ['/api/products/abc', 'PUT'],
    ['/api/products/abc', 'DELETE'],
    ['/api/categories', 'POST'],
    ['/api/deals', 'POST'],
    ['/api/deals/abc', 'PATCH'],
    ['/api/deals/abc', 'DELETE'],
    ['/api/settings', 'PUT'],
    ['/api/seed-categories', 'POST'],
    ['/api/seed-categories', 'GET'],
    ['/api/some-future-endpoint', 'POST'],
  ])('locks %s %s', (path, method) => {
    expect(requiresAdmin(path, method)).toBe(true)
  })

  it.each([
    ['/', 'GET'],
    ['/shop', 'GET'],
    ['/administrator-bio', 'GET'],
    ['/admin/login', 'GET'],
    ['/admin/login/', 'GET'],
    ['/api/admin/login', 'POST'],
    ['/api/admin/logout', 'POST'],
    ['/api/products', 'GET'],
    ['/api/products/abc', 'GET'],
    ['/api/categories', 'GET'],
    ['/api/deals', 'GET'],
    ['/api/settings', 'GET'],
    ['/api/products', 'HEAD'],
    ['/api/products', 'OPTIONS'],
    ['/api/cart/submit-inquiry', 'POST'],
    ['/api/cart/submit-inquiry/', 'POST'],
    ['/api/contact/submit', 'POST'],
    ['/api/custom-order/submit', 'POST'],
  ])('leaves %s %s public', (path, method) => {
    expect(requiresAdmin(path, method)).toBe(false)
  })

  it('treats method names case-insensitively', () => {
    expect(requiresAdmin('/api/products', 'get')).toBe(false)
    expect(requiresAdmin('/api/products', 'delete')).toBe(true)
  })
})

describe('safeNextPath', () => {
  it.each([
    ['/admin/deals', '/admin/deals'],
    ['/admin/products/edit/1?tab=images', '/admin/products/edit/1?tab=images'],
    [null, '/admin/dashboard'],
    ['', '/admin/dashboard'],
    ['https://evil.example.com', '/admin/dashboard'],
    ['//evil.example.com/admin', '/admin/dashboard'],
    ['/shop', '/admin/dashboard'],
    ['/admin/login', '/admin/dashboard'],
    ['/admin/login?next=/admin/deals', '/admin/dashboard'],
  ])('%p -> %p', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected)
  })
})

describe('getAdminCredentials', () => {
  it('returns credentials when both are set', () => {
    expect(getAdminCredentials(env)).toEqual({ user: 'janet', pass: env.ADMIN_PASSWORD })
  })

  it.each([[{}], [{ ADMIN_USER: 'janet' }], [{ ADMIN_PASSWORD: 'x' }], [{ ADMIN_USER: '', ADMIN_PASSWORD: '' }]])(
    'returns null when not fully configured: %p',
    (partial) => {
      expect(getAdminCredentials(partial)).toBeNull()
    }
  )
})

describe('timingSafeEqual', () => {
  it('matches equal strings and rejects different ones, including different lengths', async () => {
    await expect(timingSafeEqual('abc', 'abc')).resolves.toBe(true)
    await expect(timingSafeEqual('abc', 'abd')).resolves.toBe(false)
    await expect(timingSafeEqual('abc', 'abcd')).resolves.toBe(false)
  })
})

describe('checkCredentials', () => {
  it('accepts the configured username and password', async () => {
    await expect(checkCredentials('janet', env.ADMIN_PASSWORD, env)).resolves.toBe(true)
  })

  it.each([
    ['janet', 'nope'],
    ['mallory', env.ADMIN_PASSWORD],
    ['', ''],
  ])('rejects %p / %p', async (user, pass) => {
    await expect(checkCredentials(user, pass, env)).resolves.toBe(false)
  })

  it('fails closed when not configured', async () => {
    await expect(checkCredentials('', '', {})).resolves.toBe(false)
    await expect(checkCredentials('janet', 'x', { ADMIN_USER: 'janet' })).resolves.toBe(false)
  })
})

describe('session tokens', () => {
  const now = Date.UTC(2026, 11, 5, 12, 0, 0)

  it('round-trips a valid token', async () => {
    const token = await createSessionToken(3600, env, now)
    expect(token).toEqual(expect.any(String))
    await expect(verifySessionToken(token, env, now + 1000)).resolves.toBe(true)
  })

  it('rejects an expired token', async () => {
    const token = await createSessionToken(3600, env, now)
    await expect(verifySessionToken(token, env, now + 3601 * 1000)).resolves.toBe(false)
  })

  it('rejects a token after the password changes (signs out every device)', async () => {
    const token = await createSessionToken(3600, env, now)
    await expect(verifySessionToken(token, { ...env, ADMIN_PASSWORD: 'new password' }, now)).resolves.toBe(false)
  })

  it('rejects a token after the username changes', async () => {
    const token = await createSessionToken(3600, env, now)
    await expect(verifySessionToken(token, { ...env, ADMIN_USER: 'someone' }, now)).resolves.toBe(false)
  })

  it('rejects a tampered payload (e.g. extended expiry)', async () => {
    const token = (await createSessionToken(3600, env, now))!
    const [, signature] = token.split('.')
    const forgedPayload = Buffer.from(JSON.stringify({ u: 'janet', exp: 4102444800 })).toString('base64url')
    await expect(verifySessionToken(`${forgedPayload}.${signature}`, env, now)).resolves.toBe(false)
  })

  it.each([[null], [''], ['garbage'], ['a.b'], ['a.b.c']])('rejects malformed token %p', async (token) => {
    await expect(verifySessionToken(token, env, now)).resolves.toBe(false)
  })

  it('cannot create or verify sessions when not configured', async () => {
    await expect(createSessionToken(3600, {}, now)).resolves.toBeNull()
    const token = await createSessionToken(3600, env, now)
    await expect(verifySessionToken(token, {}, now)).resolves.toBe(false)
  })
})

describe('readCookie / isAuthorizedAdmin', () => {
  it('finds the session cookie among others', () => {
    expect(readCookie(cookieHeaders('abc.def'), SESSION_COOKIE)).toBe('abc.def')
    expect(readCookie(new Headers(), SESSION_COOKIE)).toBeNull()
  })

  it('accepts a request with a valid session cookie', async () => {
    const token = await createSessionToken(3600, env)
    await expect(isAuthorizedAdmin(cookieHeaders(token), env)).resolves.toBe(true)
  })

  it('rejects a request without one', async () => {
    await expect(isAuthorizedAdmin(cookieHeaders(null), env)).resolves.toBe(false)
  })
})

describe('sessionCookieOptions', () => {
  it('is httpOnly, Lax and site-wide, and Secure in production', () => {
    expect(sessionCookieOptions(false, { NODE_ENV: 'production' })).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
    })
  })

  it('lasts 30 days only when "keep me signed in" is ticked', () => {
    expect(sessionCookieOptions(true, {}).maxAge).toBe(REMEMBER_ME_SECONDS)
    expect(sessionCookieOptions(false, {})).not.toHaveProperty('maxAge')
  })
})

describe('unauthorizedResponse / requireAdmin', () => {
  it('returns 401 JSON when configured', async () => {
    const res = unauthorizedResponse(env)
    expect(res.status).toBe(401)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    await expect(res.json()).resolves.toEqual({ error: 'Not signed in.' })
  })

  it('returns 503 when not configured', () => {
    expect(unauthorizedResponse({}).status).toBe(503)
  })

  it('requireAdmin returns null for a signed-in request and 401 otherwise', async () => {
    const token = await createSessionToken(3600, env)
    const signedIn = new Request('https://example.com/api/products', { method: 'POST', headers: cookieHeaders(token) })
    const anonymous = new Request('https://example.com/api/products', { method: 'POST' })
    await expect(requireAdmin(signedIn, env)).resolves.toBeNull()
    expect((await requireAdmin(anonymous, env))?.status).toBe(401)
  })
})
