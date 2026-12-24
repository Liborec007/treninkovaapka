// Jen pro automatickou kontrolu na GitHubu: ověří, že v opravdové appce funguje to, na čem stojí.
import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { LocalNotifications } from '@capacitor/local-notifications'
import { native, SITE } from '../../lib/native.js'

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

// Projde appku od úvodu po první sérii. Mezi kroky čeká, ať jde udělat snímek.
const walk = {
  bez_uctu: () => tap('Vyzkoušet bez účtu'),
  kde: () => tap('Posilovna'),
  cil: () => tap('Pokračovat'),
  plan: () => tap('Push / Pull / Legs'),
  trenovat: () => tap('Trénovat'),
  podle_planu: () => tap('Push'),
  serie: () => tap('hotová'),
}

export async function run() {
  await sleep(1500)
  for (const [name, fn] of Object.entries(checks)) {
    const out = await fn().catch((e) => `CHYBA ${e?.message || e}`)
    console.log(`SELFTEST ${name}: ${out || 'NE'}`)
  }
  for (const [name, fn] of Object.entries(walk)) {
    const out = await fn().then(() => 'ok', (e) => `CHYBA ${e?.message || e}`)
    console.log(`SELFTEST krok ${name}: ${out}`)
  }
  await sleep(1500)
  const { notifications } = await LocalNotifications.getPending()
  console.log(`SELFTEST pauza: naplánováno ${notifications.length}, ${notifications[0]?.body || 'bez textu'}`)
  // Upozornění za 20 s, kontrola mezitím appku schová
  console.log(`SELFTEST upozorneni_za_20s: ${await native().restAlarm(Date.now() + 20000, 'Na řadě je zkouška')}`)
  console.log('SELFTEST konec')
}
