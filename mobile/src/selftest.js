// Jen pro automatickou kontrolu na GitHubu: ověří, že v opravdové appce funguje to, na čem stojí.
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { LocalNotifications } from '@capacitor/local-notifications'
import { native, SITE } from '../../lib/native.js'
import { saveSettings, takeDelivery } from '../../lib/store.js'

const checks = {
  nativni: async () => Capacitor.isNativePlatform() && Capacitor.getPlatform(),
  sifrovani: async () => {
    const key = await crypto.subtle.importKey('raw', new Uint8Array(32), 'PBKDF2', false, ['deriveBits'])
    const t = performance.now()
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(16), iterations: 600000 }, key, 256)
    return `${Math.round(performance.now() - t)} ms`
  },
  server: async () => {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
    const res = await fetch(`${SITE}/api/sync/${id}`, { cache: 'no-store' })
    return res.status === 404 && 'odpovídá'
  },
  server_zapis_projde_pres_cors: async () => {
    const res = await fetch(`${SITE}/api/sync/spatne-id`, { method: 'PUT', headers: { 'content-type': 'application/octet-stream', 'x-if-none-match': '*' }, body: new Uint8Array(20) })
    return res.status === 400 && 'odpovídá'
  },
  soubory: async () => {
    await Filesystem.writeFile({ path: 'zkouska.txt', data: 'ěšč', directory: Directory.Data, encoding: Encoding.UTF8 })
    const { data } = await Filesystem.readFile({ path: 'zkouska.txt', directory: Directory.Data, encoding: Encoding.UTF8 })
    await Filesystem.deleteFile({ path: 'zkouska.txt', directory: Directory.Data })
    return data === 'ěšč' && 'ok'
  },
  upozorneni: async () => (await LocalNotifications.checkPermissions()).display,
  pisma: async () => { await document.fonts.ready; return document.fonts.check('16px "DM Sans Variable"', 'ěščř') && 'ok' },
  obrazovka: async () => document.querySelector('h1')?.textContent,
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Klepne na tlačítko podle textu, jako by to udělal člověk
async function tap(text) {
  for (let i = 0; i < 40; i++) {
    const el = [...document.querySelectorAll('button, a')].find((e) => e.offsetParent && !e.disabled && e.textContent.trim().includes(text))
    if (el) {
      el.click()
      return sleep(1800)
    }
    await sleep(200)
  }
  throw new Error(`není tu tlačítko ${text}`)
}

// Napíše text do pole, jako by to udělal člověk
async function write(text) {
  const el = document.querySelector('.ask-ex input')
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, text)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  return sleep(1800)
}

// Projde appku od úvodu po druhou sérii. Mezi kroky čeká, ať jde udělat snímek.
const walk = {
  bez_uctu: () => tap('Vyzkoušet bez účtu'),
  posilovna: () => tap('Jsem v posilovně'),
  cvik: () => write('benč 60x8'),
  zapsat: () => tap('Zapsat Bench press'),
  dalsi_serie: () => tap('Zapsat 2. sérii'),
}

// Výsledek jde do konzole i do souboru, odkud si ho kontrola přečte
const lines = []
async function log(text) {
  lines.push(text)
  console.log(`SELFTEST ${text}`)
  await Filesystem.writeFile({ path: 'kontrola.txt', data: lines.join('\n') + '\n', directory: Directory.Data, encoding: Encoding.UTF8 }).catch(() => {})
}

export async function run() {
  const ios = Capacitor.getPlatform() === 'ios'
  if (ios) saveSettings({ alarm: false }) // systémové okno s dotazem by zakrylo snímky
  await sleep(1500)
  for (const [name, fn] of Object.entries(checks)) await log(`${name}: ${(await fn().catch((e) => `CHYBA ${e?.message || e}`)) || 'NE'}`)
  for (const [name, fn] of Object.entries(walk)) await log(`krok ${name}: ${await fn().then(() => 'ok', (e) => `CHYBA ${e?.message || e}`)}`)
  await sleep(1500)
  if (!ios) {
    const { notifications } = await LocalNotifications.getPending()
    await log(`pauza: naplánováno ${notifications.length}, ${notifications[0]?.body || 'bez textu'}`)
  }
  location.hash = '#/hodinky'
  await sleep(2500)
  const health = native().health
  if (ios) {
    // Okno s povolením čeká na člověka, stačí vidět, že se otevřelo
    health.connect().then((r) => log(`zdravi: ${r}`), (e) => log(`zdravi: CHYBA ${e?.message || e}`))
    await sleep(4000)
  } else {
    await log(`zdravi pripojeni: ${await health.connect().catch((e) => `CHYBA ${e?.message || e}`)}`)
    const data = await health.read(Date.now() - 7 * 86400e3).catch((e) => ({ chyba: e?.message || String(e) }))
    await log(`zdravi data: ${JSON.stringify(data)}`)
    await log(`zdravi vzdalenost a tep: ${data.activities?.some((a) => a.t === 'running' && a.m === 5000 && a.hr === 151 && !a.kcal) ? 'ok' : 'NESEDÍ'}`)
    if (data.activities) await log(`zdravi v appce: ${JSON.stringify(takeDelivery(data))}`)
    await log(`upozorneni_za_20s: ${await native().restAlarm(Date.now() + 20000, 'Na řadě je zkouška')}`)
  }
  await log('konec')
}
