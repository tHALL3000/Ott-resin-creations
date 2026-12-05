import { adminFetch } from '../adminFetch'

beforeEach(() => {
  window.history.replaceState({}, '', '/admin/dashboard')
  global.fetch = jest.fn()
})

it('returns response on 200 without redirecting', async () => {
  ;(global.fetch as jest.Mock).mockResolvedValue({ status: 200 })
  const redirect = jest.fn()
  const res = await adminFetch('/api/products', { method: 'POST' }, redirect)
  expect(res.status).toBe(200)
  expect(redirect).not.toHaveBeenCalled()
})

it('returns non-401 error response without redirecting', async () => {
  ;(global.fetch as jest.Mock).mockResolvedValue({ status: 500 })
  const redirect = jest.fn()
  const res = await adminFetch('/api/products', { method: 'POST' }, redirect)
  expect(res.status).toBe(500)
  expect(redirect).not.toHaveBeenCalled()
})

it('passes url and init to fetch unchanged', async () => {
  ;(global.fetch as jest.Mock).mockResolvedValue({ status: 200 })
  const init: RequestInit = { method: 'DELETE', headers: { 'X-Test': '1' } }
  await adminFetch('/api/products/123', init)
  expect(global.fetch).toHaveBeenCalledWith('/api/products/123', init)
})

it('calls redirect with login URL with next and expired=1 on 401', async () => {
  ;(global.fetch as jest.Mock).mockResolvedValue({ status: 401 })
  const redirect = jest.fn()
  adminFetch('/api/products/123', { method: 'DELETE' }, redirect)
  await new Promise(r => setTimeout(r, 10))
  expect(redirect).toHaveBeenCalledWith('/admin/login?next=%2Fadmin%2Fdashboard&expired=1')
})

it('includes search in the next param when present', async () => {
  ;(global.fetch as jest.Mock).mockResolvedValue({ status: 401 })
  window.history.replaceState({}, '', '/admin/deals?page=2')
  const redirect = jest.fn()
  adminFetch('/api/deals/123', { method: 'PATCH' }, redirect)
  await new Promise(r => setTimeout(r, 10))
  expect(redirect).toHaveBeenCalledWith('/admin/login?next=%2Fadmin%2Fdeals%3Fpage%3D2&expired=1')
})

it('never resolves on 401 — code after await does not run', async () => {
  ;(global.fetch as jest.Mock).mockResolvedValue({ status: 401 })
  const redirect = jest.fn()
  let ran = false
  const p = adminFetch('/api/x', { method: 'DELETE' }, redirect).then(() => { ran = true })
  await Promise.race([p, new Promise(r => setTimeout(r, 50))])
  expect(ran).toBe(false)
})
