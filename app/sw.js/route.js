// Service worker: appka se po prvním otevření spustí i bez signálu.
// Verze se mění s každým nasazením, takže se nová appka sama stáhne na pozadí.
export const dynamic = 'force-static'

const VERSION = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || String(Date.now())

const code = `
const CACHE = 'ta-${VERSION}'
const SHELL = ['/app', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/manifest.webmanifest']

async function precache() {
  const cache = await caches.open(CACHE)
  await cache.addAll(SHELL)
  const html = await (await cache.match('/app')).text()
  const urls = [...new Set(html.match(/\\/_next\\/static\\/[^"'\\\\\\s)]+/g) || [])]
  await Promise.all(urls.map((u) => cache.add(u).catch(() => {})))
  for (const u of urls.filter((u) => u.includes('.css'))) {
    const res = await cache.match(u)
    if (!res) continue
    const css = await res.text()
    const fonts = [...css.matchAll(/url\\(["']?([^"')]+\\.woff2)["']?\\)/g)].map((m) => new URL(m[1], new URL(u, location.origin)).pathname)
    await Promise.all([...new Set(fonts)].map((f) => cache.add(f).catch(() => {})))
  }
}

self.addEventListener('install', (e) => e.waitUntil(precache().then(() => self.skipWaiting())))
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ta-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
)

async function shell(request) {
  const cache = await caches.open(CACHE)
  try {
    const res = await fetch(request, { signal: AbortSignal.timeout(4000) })
    if (res.ok && !res.redirected) cache.put('/app', res.clone())
    return res
  } catch {
    return (await cache.match('/app')) || Response.error()
  }
}

async function asset(request) {
  const hit = await caches.match(request, { ignoreVary: true })
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok) (await caches.open(CACHE)).put(request, res.clone())
  return res
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  if (e.request.mode === 'navigate') {
    if (url.pathname === '/app') e.respondWith(shell(e.request))
    return
  }
  if (url.pathname.startsWith('/_next/static/') || SHELL.includes(url.pathname) && url.pathname !== '/app') e.respondWith(asset(e.request))
})
`

export function GET() {
  return new Response(code, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'service-worker-allowed': '/' } })
}
