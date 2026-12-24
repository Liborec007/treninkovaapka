'use client'
import { decrypt, deriveCached, encrypt } from './crypto.js'
import { SITE } from './native.js'
import { applyMerged, getState, mergeData, onDataChange, resetAll, setSync, syncable } from './store.js'

const url = (id) => `${SITE}/api/sync/${id}`
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

let running = null
let timer = null

// Vrátí 'ok' nebo důvod, proč se záloha nepovedla
// replace = data v telefonu nahradit tím, co je v záloze (až když se záloha opravdu načte)
async function run(code, { replace = false } = {}) {
  const { id, key } = await deriveCached(code)
  for (let attempt = 0; attempt < 5; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 400 * attempt)) // úložiště chvíli po zápisu ještě vrací starý stav
    const res = await fetch(url(id), { cache: 'no-store' })
    if (res.status === 429) return 'limit'
    if (res.status === 503) return 'off'
    if (!res.ok && res.status !== 404) return 'server'

    let etag = null
    let remote = null
    if (res.ok) {
      etag = res.headers.get('x-etag')
      remote = await decrypt(key, new Uint8Array(await res.arrayBuffer()))
      if (replace && attempt === 0) resetAll()
      const merged = mergeData(syncable(getState()), remote)
      if (!same(merged, syncable(getState()))) applyMerged(merged)
      if (same(syncable(getState()), remote)) return 'ok'
    } else if (replace && attempt === 0) resetAll()

    const put = await fetch(url(id), {
      method: 'PUT',
      headers: { 'content-type': 'application/octet-stream', ...(etag ? { 'x-if-match': etag } : { 'x-if-none-match': '*' }) },
      body: await encrypt(key, syncable(getState())),
    })
    if (put.ok) return 'ok'
    if (put.status === 413) return 'size'
    if (put.status === 429) return 'limit'
    if (put.status === 503) return 'off'
    if (put.status !== 412) return 'server'
    // Mezitím zapsalo jiné zařízení: načíst znovu a sloučit
  }
  return 'server'
}

export function syncNow() {
  const { sync } = getState()
  if (!sync?.code) return Promise.resolve('none')
  if (running) return running
  running = run(sync.code)
    .catch(() => 'offline')
    .then((result) => {
      const cur = getState().sync
      if (cur?.code === sync.code) setSync({ ...cur, at: result === 'ok' ? Date.now() : cur.at || null, error: result === 'ok' ? null : result })
      return result
    })
    .finally(() => {
      running = null
    })
  return running
}

export async function connectCode(code, opts) {
  const result = await run(code, opts).catch(() => 'offline')
  if (result === 'ok') setSync({ code, at: Date.now(), error: null })
  return result
}

export async function deleteBackup() {
  const { sync } = getState()
  if (!sync?.code) return 'none'
  const { id } = await deriveCached(sync.code)
  const res = await fetch(url(id), { method: 'DELETE' }).catch(() => null)
  if (!res) return 'offline'
  if (!res.ok) return 'server'
  setSync(null)
  return 'ok'
}

export function startSync() {
  const later = (ms) => {
    clearTimeout(timer)
    timer = setTimeout(syncNow, ms)
  }
  onDataChange(() => getState().sync?.code && later(2500))
  const onShow = () => {
    const { sync } = getState()
    if (document.visibilityState === 'visible' && sync?.code && Date.now() - (sync.at || 0) > 5 * 60e3) later(300)
  }
  const onOnline = () => getState().sync?.error && later(500)
  document.addEventListener('visibilitychange', onShow)
  window.addEventListener('online', onOnline)
  if (getState().sync?.code) later(800)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onShow)
    window.removeEventListener('online', onOnline)
  }
}

export const SYNC_MESSAGES = {
  offline: 'Teď nejsi online. Zkusím to znovu, až bude signál.',
  limit: 'Moc pokusů za sebou. Zkus to za pár minut.',
  size: 'Záloha je moc velká. Stáhni si data do Excelu.',
  off: 'Záloha je teď vypnutá. Data zůstávají v telefonu.',
  server: 'Záloha se nepovedla. Data v telefonu jsou v pořádku, zkusím to znovu.',
}
