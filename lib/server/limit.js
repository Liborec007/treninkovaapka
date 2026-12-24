// Jednoduchá brzda proti zneužití. Drží se v paměti jedné instance, na hrubé zahlcení stačí.
const hits = new Map()

export function tooMany(request, name, max, windowMs, who = null) {
  const ip = who || (request.headers.get('x-forwarded-for') || 'local').split(',')[0].trim()
  const now = Date.now()
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k)
  const key = `${name}:${ip}`
  const h = hits.get(key)
  if (!h || h.until < now) {
    hits.set(key, { n: 1, until: now + windowMs })
    return false
  }
  h.n++
  return h.n > max
}

// Volat smí jen vlastní web (a appka v telefonu)
const ALLOWED = ['capacitor://localhost', 'https://localhost']
export function foreignOrigin(request) {
  const origin = request.headers.get('origin')
  if (!origin || ALLOWED.includes(origin)) return false
  return new URL(origin).host !== request.headers.get('host')
}

export function cors(request) {
  const origin = request.headers.get('origin')
  return ALLOWED.includes(origin)
    ? {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, PUT, POST, DELETE, OPTIONS',
        'access-control-allow-headers': 'content-type, x-if-match, x-if-none-match',
        'access-control-expose-headers': 'x-etag',
        vary: 'origin',
      }
    : {}
}

export const preflight = (request) => new Response(null, { status: 204, headers: cors(request) })
