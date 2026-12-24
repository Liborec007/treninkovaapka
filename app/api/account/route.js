import { z } from 'zod'
import { enabled } from '@/lib/server/backup.js'
import { cors, foreignOrigin, preflight, tooMany } from '@/lib/server/limit.js'
import { checkAuth, checkProof, createUser, deleteUser, findUser, replaceCredentials } from '@/lib/server/users.js'

export const dynamic = 'force-dynamic'

const Hex = z.string().regex(/^[0-9a-f]{64}$/)
const Cred = { salt: z.string().regex(/^[A-Za-z0-9+/=]{24}$/), auth: Hex, wrapped: z.string().regex(/^[A-Za-z0-9+/=]{40,200}$/) }
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('salt'), user: Hex }),
  z.object({ action: z.literal('register'), user: Hex, proof: Hex, ...Cred }),
  z.object({ action: z.literal('login'), user: Hex, auth: Hex }),
  z.object({ action: z.literal('recover'), user: Hex, proof: Hex, ...Cred }),
  z.object({ action: z.literal('change'), user: Hex, auth: Hex, next: z.object(Cred) }),
  z.object({ action: z.literal('delete'), user: Hex, auth: Hex }),
])

const QUARTER = 15 * 60e3

export async function POST(request) {
  const json = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...cors(request) } })
  if (foreignOrigin(request)) return json(403, { error: 'server' })
  if (!enabled()) return json(503, { error: 'off' })
  const parsed = Body.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return json(400, { error: 'server' })
  const b = parsed.data

  // Zvlášť brzda na adresu a zvlášť na účet, ať nejde hádat hesla z víc míst
  if (tooMany(request, 'ucet', 60, QUARTER) || (b.action !== 'salt' && tooMany(request, `ucet-${b.user}`, 10, QUARTER, b.user))) return json(429, { error: 'limit' })

  try {
    if (b.action === 'register') return (await createUser(b.user, b, b.proof)) ? json(201, {}) : json(409, { error: 'exists' })

    const user = await findUser(b.user)
    if (!user) return json(404, { error: 'none' })
    if (b.action === 'salt') return json(200, { salt: user.salt })

    if (b.action === 'recover') {
      if (!checkProof(user, b.proof)) return json(401, { error: 'proof' })
      return (await replaceCredentials(b.user, user, b)) ? json(200, {}) : json(409, { error: 'server' })
    }

    if (!checkAuth(user, b.auth)) return json(401, { error: 'password' })
    if (b.action === 'login') return json(200, { wrapped: user.wrapped })
    if (b.action === 'change') return (await replaceCredentials(b.user, user, b.next)) ? json(200, {}) : json(409, { error: 'server' })
    await deleteUser(b.user)
    return json(200, {})
  } catch (e) {
    console.error('účet:', e?.name, e?.message)
    return json(502, { error: 'server' })
  }
}

export const OPTIONS = preflight
