/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { POST as login } from '../login/route'
import { POST as logout } from '../logout/route'
import { REMEMBER_ME_SECONDS, SESSION_COOKIE, verifySessionToken } from '@/lib/auth/adminAuth'

const PASSWORD = 'correct horse battery staple'

const loginRequest = (body: unknown) =>
  new NextRequest('https://shop.example.com/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })

const sessionCookie = (res: Response) =>
  res.headers
    .getSetCookie()
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`))

describe('POST /api/admin/login', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    process.env.ADMIN_USER = 'janet'
    process.env.ADMIN_PASSWORD = PASSWORD
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it('signs in with the right credentials and sets a secure session cookie', async () => {
    const res = await login(loginRequest({ username: 'janet', password: PASSWORD, remember: false }))
    expect(res.status).toBe(200)

    const cookie = sessionCookie(res)!
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/SameSite=lax/i)
    expect(cookie).toMatch(/Path=\//)
    expect(cookie).not.toMatch(/Max-Age/i) // ends when the browser closes

    const token = decodeURIComponent(cookie.split(';')[0].split('=')[1])
    await expect(verifySessionToken(token)).resolves.toBe(true)
  })

  it('keeps Janet signed in for 30 days when she asks', async () => {
    const res = await login(loginRequest({ username: 'janet', password: PASSWORD, remember: true }))
    expect(sessionCookie(res)).toMatch(new RegExp(`Max-Age=${REMEMBER_ME_SECONDS}`))
  })

  it.each([
    [{ username: 'janet', password: 'wrong' }],
    [{ username: 'mallory', password: PASSWORD }],
  ])('rejects bad credentials %p without setting a cookie', async (body) => {
    const res = await login(loginRequest(body))
    expect(res.status).toBe(401)
    expect(sessionCookie(res)).toBeUndefined()
    await expect(res.json()).resolves.toEqual({ error: expect.stringMatching(/didn't match/) })
  })

  it.each([[{}], [{ username: 'janet' }], [{ username: 1, password: 2 }], ['not json']])(
    'rejects an invalid body %p with 400',
    async (body) => {
      const res = await login(loginRequest(body))
      expect(res.status).toBe(400)
    }
  )

  it('refuses to sign anyone in when admin access is not configured', async () => {
    delete process.env.ADMIN_PASSWORD
    const res = await login(loginRequest({ username: 'janet', password: '' }))
    expect(res.status).toBe(503)
    expect(sessionCookie(res)).toBeUndefined()
  })
})

describe('POST /api/admin/logout', () => {
  it('clears the session cookie', async () => {
    const res = await logout()
    expect(res.status).toBe(200)
    expect(sessionCookie(res)).toMatch(/Max-Age=0/)
  })
})
