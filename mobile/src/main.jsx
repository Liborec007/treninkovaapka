// Vstup appky pro Android a iPhone: stejné obrazovky jako na webu, navíc napojené na telefon.
import { createRoot } from 'react-dom/client'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { App as Phone } from '@capacitor/app'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { LocalNotifications } from '@capacitor/local-notifications'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { KeepAwake } from '@capacitor-community/keep-awake'
import App from '../../components/App.jsx'
import { setNative } from '../../lib/native.js'
import { KEY, watch } from '../../lib/store.js'
import { health } from './health.js'

const quiet = () => {}
const android = Capacitor.getPlatform() === 'android'

// ---- Upozornění na konec pauzy ----

const ALARM = 1
let turn = 0
let mute

// 'ok' = smí se upozornit, 'exact' = chybí jen přesný budík (Android), 'no' = zakázáno
async function permission(openSettings) {
  let p = await LocalNotifications.checkPermissions()
  if (p.display.startsWith('prompt')) p = await LocalNotifications.requestPermissions()
  if (p.display !== 'granted') return 'no'
  if (!android) return 'ok'
  // Bez přesného budíku by Android pauzu ohlásil i o několik minut později, to je horší než nic
  let e = await LocalNotifications.checkExactNotificationSetting()
  if (e.exact_alarm !== 'granted' && openSettings) e = await LocalNotifications.changeExactNotificationSetting()
  return e.exact_alarm === 'granted' ? 'ok' : 'exact'
}

const cancel = () => LocalNotifications.cancel({ notifications: [{ id: ALARM }] }).catch(quiet)

async function restAlarm(at, body) {
  const mine = ++turn
  clearTimeout(mute)
  await cancel()
  if (!at || at - Date.now() < 3000) return 'ok'
  const state = await permission(false)
  if (state !== 'ok' || mine !== turn) return state
  await LocalNotifications.schedule({
    notifications: [{ id: ALARM, title: 'Pauza skončila', body, sound: 'pauza.wav', channelId: 'pauza', schedule: { at: new Date(at), allowWhileIdle: true } }],
  })
  // S otevřenou appkou pípne sama appka, upozornění by bylo navíc
  mute = setTimeout(() => document.visibilityState === 'visible' && cancel(), at - Date.now() - 1200)
  return 'ok'
}

// ---- Soubory ----

const base64 = (bytes) => {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

async function saveFile(bytes, name) {
  const { uri } = await Filesystem.writeFile({ path: name, data: base64(bytes), directory: Directory.Cache })
  await Share.share({ title: name, files: [uri] }).catch(quiet)
}

// Telefon může úložiště prohlížeče promazat, když dochází místo. Druhá kopie proto leží v souborech appky.
const COPY = { path: 'stav.json', directory: Directory.Data, encoding: Encoding.UTF8 }

async function restore() {
  if (localStorage.getItem(KEY)) return
  try {
    const { data } = await Filesystem.readFile(COPY)
    if (JSON.parse(data)?.v) localStorage.setItem(KEY, data)
  } catch {}
}

let timer
const keepCopy = () => {
  clearTimeout(timer)
  timer = null
  const data = localStorage.getItem(KEY)
  if (data) Filesystem.writeFile({ ...COPY, data }).catch(quiet)
}

// Starší WebView nechává kolem stránky pruhy v tmavé barvě okna, ikony na nich musí zůstat světlé
const strips = android && Number(/Chrome\/(\d+)/.exec(navigator.userAgent)?.[1]) < 140

setNative({
  buzz: (kind) => (kind === 'end' ? Haptics.notification({ type: NotificationType.Success }) : Haptics.impact({ style: ImpactStyle.Medium })).catch(quiet),
  awake: (on) => (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(quiet),
  theme: (light) => SystemBars.setStyle({ style: light && !strips ? SystemBarsStyle.Light : SystemBarsStyle.Dark }).catch(quiet),
  restAlarm: (at, body) => restAlarm(at, body).catch(quiet),
  allowAlarm: () => permission(true).then((p) => p === 'ok', () => false),
  saveFile,
  health,
})

// Tlačítko Zpět: nejdřív zavře okno, pak se vrátí o obrazovku a teprve z úvodu appku schová
Phone.addListener('backButton', () => {
  const sheet = [...document.querySelectorAll('dialog[open]')].at(-1)
  if (sheet) sheet.dispatchEvent(new Event('cancel', { cancelable: true }))
  else if (/^#\/?.+/.test(location.hash)) history.back()
  else Phone.minimizeApp()
})
Phone.addListener('pause', keepCopy)

if (android) LocalNotifications.createChannel({ id: 'pauza', name: 'Konec pauzy', description: 'Ozve se, když mezi sériemi doběhne pauza', importance: 4, sound: 'pauza.wav', vibration: true }).catch(quiet)

await restore()
watch(() => { timer ??= setTimeout(keepCopy, 1500) })
createRoot(document.getElementById('app')).render(<App />)
if (process.env.SELFTEST) import('./selftest.js').then((m) => m.run())
