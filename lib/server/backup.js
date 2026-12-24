import { BlobPreconditionFailedError, del, get, put } from '@vercel/blob'

// Jen pro místní testy bez Vercelu
const memory = process.env.SYNC_MEMORY === '1' ? (globalThis.__zalohy ??= new Map()) : null

export const enabled = () => !!(memory || process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN)

export async function load(path) {
  if (memory) return memory.get(path) || null
  const res = await get(path, { access: 'private', useCache: false })
  if (res?.statusCode !== 200) return null
  return { etag: res.blob.etag, body: new Uint8Array(await new Response(res.stream).arrayBuffer()) }
}

// etag = null znamená, že záloha ještě nesmí existovat. Vrací false, když ji mezitím změnilo jiné zařízení.
export async function save(path, body, etag) {
  if (memory) {
    const cur = memory.get(path)
    if ((cur?.etag ?? null) !== etag) return false
    memory.set(path, { body, etag: `"${Math.random()}"` })
    return true
  }
  try {
    await put(path, Buffer.from(body), {
      access: 'private',
      contentType: 'application/octet-stream',
      cacheControlMaxAge: 60,
      ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
    })
    return true
  } catch (e) {
    if (e instanceof BlobPreconditionFailedError || /already exists/i.test(e?.message || '')) return false
    throw e
  }
}

export async function remove(path) {
  if (memory) return void memory.delete(path)
  await del(path)
}
