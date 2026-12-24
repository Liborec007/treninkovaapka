'use client'
// Přímé napojení na Garmin osobním klíčem. Klíč je v nastavení (v účtu jen zašifrovaný), náš server ho jen předá Garminu.
import { addDays, dayKey, diffDays } from './dates.js'
import { hrvAdvice } from './garmin.js'
import { SITE } from './native.js'
import { getState, saveSettings, setGarmin, takeDelivery } from './store.js'

export const looksLikeKey = (text) => /^[\x21-\x7e]{16,4000}$/.test(String(text || '').trim())

const tailOf = (key) => key.slice(-8)

async function ask(key, range) {
  const kept = getState().garmin
  const token = kept?.tail === tailOf(key) && kept.exp > Date.now() + 10 * 60e3 ? kept.token : null
  let res
  try {
    res = await fetch(`${SITE}/api/garmin`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...(token ? { token } : { key }), ...range }) })
  } catch {
    return { error: 'offline' }
  }
  const body = await res.json().catch(() => ({}))
  if (res.ok) return body
  if (body.error === 'key' && token) { // přístup přestal platit dřív, zkusí se nový
    setGarmin({ ...kept, token: null, exp: 0 })
    return ask(key, range)
  }
  return { error: body.error || 'server' }
}

let last = 0
let busy = false

// Přidá nové tréninky z Garminu. Vrací { added, paired }, { error } nebo null, když není co dělat.
// error: key (klíč neplatí), limit, garmin, server, offline
export async function garminNow({ force = false, key = getState().settings.garminKey } = {}) {
  const kept = getState().garmin
  if (!key || busy || (!force && (kept?.bad || Date.now() - last < 15 * 60e3))) return null
  busy = true
  last = Date.now()
  try {
    const today = dayKey()
    const mine = kept?.tail === tailOf(key) ? kept : null
    const full = !mine?.fullAt || Date.now() - mine.fullAt > 20 * 3600e3
    // Poprvé čtvrt roku zpátky, potom s týdenním přesahem: hodinky se někdy ozvou pozdě
    const back = mine?.at ? Math.min(89, diffDays(dayKey(new Date(mine.at)), today) + 7) : 89
    const data = await ask(key, { since: addDays(today, -back), today, full })
    if (data.error) {
      if (data.error === 'key' && key === getState().settings.garminKey) setGarmin({ tail: tailOf(key), at: mine?.at, bad: true })
      return { error: data.error }
    }
    const advice = hrvAdvice(data.hrv, today)
    const result = takeDelivery(advice ? { ...data, advice } : data)
    if (key !== getState().settings.garminKey) saveSettings({ garminKey: key })
    const { token = getState().garmin?.token, exp = getState().garmin?.exp } = data
    setGarmin({ tail: tailOf(key), token, exp, at: Date.now(), fullAt: full ? Date.now() : mine.fullAt })
    return result
  } finally {
    busy = false
  }
}

export const garminOff = () => {
  setGarmin(null)
  saveSettings({ garminKey: null })
}
