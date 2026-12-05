type RedirectFn = (url: string) => void

export async function adminFetch(
  url: string,
  init?: RequestInit,
  _redirect: RedirectFn = (u) => { window.location.href = u }
): Promise<Response> {
  const res = await fetch(url, init)
  if (res.status !== 401) return res
  const next = window.location.pathname + window.location.search
  _redirect('/admin/login?next=' + encodeURIComponent(next) + '&expired=1')
  return new Promise(() => {})
}
