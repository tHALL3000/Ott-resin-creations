/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { proxy } from '../proxy'
import { SESSION_COOKIE, createSessionToken } from '@/lib/auth/adminAuth'

const request = (path: string, method = 'GET', cookie?: string) =>
  new NextRequest(`https://shop.example.com${path}`, {
    method,
    headers: cookie ? { cookie } : {},
  })

// NextResponse.next() marks pass-through responses with this header.
const passedThrough = (res: Response) => res.headers.get('x-middleware-next') === '1'
const redirectedTo = (res: Response) => {
  const location = res.headers.get('location')
  return location ? new URL(location).pathname + new URL(location).search : null
}

describe('proxy', () => {
  const originalEnv = { ...process.env }
  let session: string

  beforeEach(async () => {
    process.env.ADMIN_USER = 'janet'
    process.env.ADMIN_PASSWORD = 'correct horse battery staple'
    session = `${SESSION_COOKIE}=${await createSessionToken(3600)}`
  })

  afterAll(() => {
    process.env = originalEnv
  })

  describe('admin pages', () => {
    it('sends an anonymous visitor to the login page, remembering where they were going', async () => {
      const res = await proxy(request('/admin/products/edit/42?tab=images'))
      expect(res.status).toBe(307)
      expect(redirectedTo(res)).toBe('/admin/login?next=%2Fadmin%2Fproducts%2Fedit%2F42%3Ftab%3Dimages')
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    })

    it('rejects a forged session cookie', async () => {
      const res = await proxy(request('/admin/dashboard', 'GET', `${SESSION_COOKIE}=forged.token`))
      expect(redirectedTo(res)).toMatch(/^\/admin\/login/)
    })

    it('lets a signed-in Janet through and marks the page noindex / no-store', async () => {
      const res = await proxy(request('/admin/dashboard', 'GET', session))
      expect(passedThrough(res)).toBe(true)
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
      expect(res.headers.get('Cache-Control')).toBe('no-store')
    })

    it('shows the login page to anonymous visitors', async () => {
      const res = await proxy(request('/admin/login'))
      expect(passedThrough(res)).toBe(true)
      expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
    })

    it('skips the login page and bare /admin when already signed in', async () => {
      expect(redirectedTo(await proxy(request('/admin/login', 'GET', session)))).toBe('/admin/dashboard')
      expect(redirectedTo(await proxy(request('/admin', 'GET', session)))).toBe('/admin/dashboard')
    })
  })

  describe('API', () => {
    it.each([
      ['/api/products', 'POST'],
      ['/api/products/abc', 'PUT'],
      ['/api/products/abc', 'DELETE'],
      ['/api/categories', 'POST'],
      ['/api/deals', 'POST'],
      ['/api/deals/abc', 'PATCH'],
      ['/api/deals/abc', 'DELETE'],
      ['/api/settings', 'PUT'],
      ['/api/seed-categories', 'POST'],
    ])('blocks anonymous %s %s with 401 JSON', async (path, method) => {
      const res = await proxy(request(path, method))
      expect(res.status).toBe(401)
      await expect(res.json()).resolves.toEqual({ error: 'Not signed in.' })
    })

    it('allows the same write when signed in', async () => {
      const res = await proxy(request('/api/products/abc', 'DELETE', session))
      expect(passedThrough(res)).toBe(true)
    })

    it.each([
      ['/api/products', 'GET'],
      ['/api/categories', 'GET'],
      ['/api/deals?active=true', 'GET'],
      ['/api/settings', 'GET'],
      ['/api/cart/submit-inquiry', 'POST'],
      ['/api/contact/submit', 'POST'],
      ['/api/custom-order/submit', 'POST'],
      ['/api/admin/login', 'POST'],
      ['/api/admin/logout', 'POST'],
    ])('leaves %s %s open', async (path, method) => {
      const res = await proxy(request(path, method))
      expect(passedThrough(res)).toBe(true)
    })
  })

  describe('when ADMIN_USER / ADMIN_PASSWORD are missing', () => {
    beforeEach(() => {
      delete process.env.ADMIN_USER
      delete process.env.ADMIN_PASSWORD
    })

    it('keeps admin pages locked (fail closed), even with an old session cookie', async () => {
      const res = await proxy(request('/admin/dashboard', 'GET', session))
      expect(redirectedTo(res)).toMatch(/^\/admin\/login/)
    })

    it('rejects API writes with 503', async () => {
      const res = await proxy(request('/api/products', 'POST', session))
      expect(res.status).toBe(503)
    })

    it('still serves the public shop', async () => {
      const res = await proxy(request('/api/products'))
      expect(passedThrough(res)).toBe(true)
    })
  })
})
