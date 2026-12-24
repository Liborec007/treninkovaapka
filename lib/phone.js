'use client'
// Tréninky z Apple Zdraví nebo Health Connect. Funguje jen v appce do telefonu, na webu most chybí.
import { native } from './native.js'
import { getState, saveSettings, takeDelivery } from './store.js'

const DAY = 86400e3
let last = 0
let busy = false

export async function healthNow(force = false) {
  const phone = native()?.health
  const { health, healthAt } = getState().settings
  if (!phone || !health || busy || (!force && Date.now() - last < 10 * 60e3)) return null
  busy = true
  last = Date.now()
  try {
    // Poprvé čtvrt roku zpátky, potom s dvoudenním překryvem: hodinky se někdy ozvou pozdě
    const data = await phone.read(healthAt ? healthAt - 2 * DAY : Date.now() - 90 * DAY)
    const result = takeDelivery(data)
    saveSettings({ healthAt: Date.now() })
    return result
  } catch {
    return null
  } finally {
    busy = false
  }
}
