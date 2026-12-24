import { enabled, load, remove, save } from '@/lib/server/backup.js'
import { cors, foreignOrigin, preflight, tooMany } from '@/lib/server/limit.js'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 1_000_000
const validId = (id) => /^[0-9a-f]{64}$/.test(id)
const path = (id) => `sync/${id}.bin`

const reply = (request, status, headers = {}, body = null) =>
  new Response(body, { status, headers: { 'cache-control': 'no-store', ...cors(request), ...headers } })

async function guard(request, params, max) {
  const { id } = await params
  if (!validId(id) || foreignOrigin(request)) return { stop: reply(request, 400) }
  if (!enabled()) return { stop: reply(request, 503) }
  if (tooMany(request, `sync-${request.method}`, max, 10 * 60e3)) return { stop: reply(request, 429) }
  return { id }
}

const failed = (request, e) => {
  console.error('záloha:', e?.name, e?.message)
  return reply(request, 502)
}

export async function GET(request, { params }) {
  const { id, stop } = await guard(request, params, 120)
  if (stop) return stop
  try {
    const found = await load(path(id))
    if (!found) return reply(request, 404)
    return reply(request, 200, { 'content-type': 'application/octet-stream', 'x-etag': found.etag }, found.body)
  } catch (e) {
    return failed(request, e)
  }
}

export async function PUT(request, { params }) {
  const { id, stop } = await guard(request, params, 60)
  if (stop) return stop
  const etag = request.headers.get('x-if-match')
  if (!etag && request.headers.get('x-if-none-match') !== '*') return reply(request, 400)
  if (Number(request.headers.get('content-length') || 0) > MAX_BYTES) return reply(request, 413)
  try {
    const body = new Uint8Array(await request.arrayBuffer())
    if (body.length > MAX_BYTES) return reply(request, 413)
    if (body.length < 14 || body[0] !== 1) return reply(request, 400)
    return reply(request, (await save(path(id), body, etag)) ? 204 : 412)
  } catch (e) {
    return failed(request, e)
  }
}

export async function DELETE(request, { params }) {
  const { id, stop } = await guard(request, params, 20)
  if (stop) return stop
  try {
    await remove(path(id))
    return reply(request, 204)
  } catch (e) {
    return failed(request, e)
  }
}

export const OPTIONS = preflight
