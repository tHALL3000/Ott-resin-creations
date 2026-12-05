/**
 * @jest-environment node
 *
 * Defense in depth: each data-changing route handler must reject anonymous
 * requests on its own, before touching the database, even if the proxy
 * matcher were ever changed.
 */
import { NextRequest } from 'next/server'

// Any database access in these tests is a failure: the guard must run first.
jest.mock('@/lib/db', () => ({
  db: new Proxy(
    {},
    {
      get() {
        throw new Error('database was touched before the admin check')
      },
    }
  ),
}))

// settings/route.ts builds its own pool at import time; allow construction,
// but fail on any query.
jest.mock('@neondatabase/serverless', () => ({
  Pool: jest.fn(() => ({})),
  neonConfig: {},
}))

jest.mock('drizzle-orm/neon-serverless', () => ({
  drizzle: () =>
    new Proxy(
      {},
      {
        get() {
          throw new Error('database was touched before the admin check')
        },
      }
    ),
}))

import * as products from '../products/route'
import * as productById from '../products/[id]/route'
import * as categories from '../categories/route'
import * as deals from '../deals/route'
import * as dealById from '../deals/[id]/route'
import * as settings from '../settings/route'
import * as seedCategories from '../seed-categories/route'

const params = { params: Promise.resolve({ id: 'abc' }) }
const anon = (path: string, method: string) =>
  new NextRequest(`https://shop.example.com${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: method === 'DELETE' ? undefined : '{}',
  })

describe('route handlers reject anonymous writes', () => {
  beforeAll(() => {
    process.env.ADMIN_USER = 'janet'
    process.env.ADMIN_PASSWORD = 'correct horse battery staple'
  })

  const cases: Array<[string, () => Promise<Response>]> = [
    ['POST /api/products', () => products.POST(anon('/api/products', 'POST'))],
    ['PUT /api/products/[id]', () => productById.PUT(anon('/api/products/abc', 'PUT'), params)],
    ['DELETE /api/products/[id]', () => productById.DELETE(anon('/api/products/abc', 'DELETE'), params)],
    ['POST /api/categories', () => categories.POST(anon('/api/categories', 'POST'))],
    ['POST /api/deals', () => deals.POST(anon('/api/deals', 'POST'))],
    ['PATCH /api/deals/[id]', () => dealById.PATCH(anon('/api/deals/abc', 'PATCH'), params)],
    ['DELETE /api/deals/[id]', () => dealById.DELETE(anon('/api/deals/abc', 'DELETE'), params)],
    ['PUT /api/settings', () => settings.PUT(anon('/api/settings', 'PUT'))],
    ['POST /api/seed-categories', () => seedCategories.POST(anon('/api/seed-categories', 'POST'))],
  ]

  it.each(cases)('%s returns 401 without touching the database', async (_label, call) => {
    const res = await call()
    expect(res.status).toBe(401)
  })
})
