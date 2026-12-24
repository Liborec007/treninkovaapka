import { z } from 'zod'
import { cors, foreignOrigin, preflight, tooMany } from '@/lib/server/limit.js'
import { readGarmin, tokenFor } from '@/lib/server/garmin.js'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const Secret = z.string().regex(/^[\x21-\x7e]{16,4000}$/)
const Day = z.string().regex(/^20\d{2}-\d{2}-\d{2}$/)
const Body = z.object({ key: Secret.optional(), token: Secret.optional(), since: Day, today: Day, full: z.boolean().default(false) }).refine((b) => b.key || b.token)

// Appka pošle klíč (nebo přístup, který z něj dostala), server se zeptá Garminu a odpověď jen předá
export async function POST(request) {
  const json = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...cors(request) } })
  if (foreignOrigin(request)) return json(403, { error: 'server' })
  if (tooMany(request, 'garmin', 30, 10 * 60e3)) return json(429, { error: 'limit' })
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json(400, { error: 'key' })
  const { key, token, ...range } = parsed.data
  try {
    const access = token ? { token } : await tokenFor(key)
    return json(200, { ...(await readGarmin(access.token, range)), ...(token ? {} : access) })
  } catch (e) {
    if (e.kind !== 'key') console.error('garmin:', e.message)
    return json(e.kind === 'key' ? 401 : e.kind === 'limit' ? 429 : 502, { error: e.kind || 'server' })
  }
}

export const OPTIONS = preflight
