'use client'
// Schránka: zašifrované místo na serveru, kam hodinky (přes pomocníka) posílají nové aktivity a appka si je vybírá.
import { boxCached, decrypt, encrypt, parseCode } from './crypto.js'
import { mergeParcel } from './garmin.js'
import { SITE } from './native.js'
import { getState, takeDelivery } from './store.js'

const url = (id) => `${SITE}/api/sync/${id}`

// Vrátí { data } nebo { error }: empty | code | offline | server
export async function openBox(input) {
  const code = parseCode(input)
  if (!code) return { error: 'code' }
  try {
    const { id, key } = await boxCached(code)
    const res = await fetch(url(id), { cache: 'no-store' })
    if (res.status === 404) return { error: 'empty', code }
    if (!res.ok) return { error: 'server', code }
    return { code, data: await decrypt(key, new Uint8Array(await res.arrayBuffer())) }
  } catch {
    return { error: 'offline', code }
  }
}

export async function emptyBox(code) {
  const { id } = await boxCached(code)
  await fetch(url(id), { method: 'DELETE' }).catch(() => {})
}

// Vloží zásilku do schránky. Volá ji pomocník, který čte Garmin (viz README).
export async function sendToBox(input, data) {
  const code = parseCode(input)
  if (!code) throw new Error('Kód nesedí')
  const { id, key } = await boxCached(code)
  for (let i = 0; i < 6; i++) {
    if (i) await new Promise((r) => setTimeout(r, 400 * i)) // úložiště chvíli po zápisu nebo smazání ještě vrací starý stav
    const res = await fetch(url(id), { cache: 'no-store' })
    if (!res.ok && res.status !== 404) throw new Error(`Server odpověděl ${res.status}`)
    const parcel = { ...mergeParcel(res.ok ? await decrypt(key, new Uint8Array(await res.arrayBuffer())) : null, data), at: Date.now() }
    const etag = res.ok ? res.headers.get('x-etag') : null
    const put = await fetch(url(id), { method: 'PUT', headers: { 'content-type': 'application/octet-stream', ...(etag ? { 'x-if-match': etag } : { 'x-if-none-match': '*' }) }, body: await encrypt(key, parcel) })
    if (put.ok) return { ok: true, ceka: parcel.activities.length }
    if (put.status !== 412) throw new Error(`Server odpověděl ${put.status}`)
  }
  throw new Error('Schránku právě mění někdo jiný')
}

// Účet data roznese do dalších zařízení, tak se schránka smaže. Bez něj v ní zůstanou, ať jdou stejným kódem přidat
// i jinde: ikona na ploše iPhonu a prohlížeč uvnitř jiné appky mají každý svoje úložiště.
export async function received(code) {
  if (getState().sync) await emptyBox(code)
}

let last = 0
let busy = false

// Po otevření appky vybere, co přibylo. Vrací počet nových a spárovaných aktivit, nebo null.
export async function checkBox(force = false) {
  const code = getState().settings.box
  if (!code || busy || (!force && Date.now() - last < 10 * 60e3)) return null
  busy = true
  last = Date.now()
  try {
    const { data, error } = await openBox(code)
    if (error) return error === 'empty' ? { added: 0, paired: 0 } : null
    if (data.at && data.at === getState().settings.boxAt) return { added: 0, paired: 0 } // tahle zásilka už tu je
    const result = takeDelivery(data, { box: code })
    await received(code)
    return result
  } finally {
    busy = false
  }
}
