// Aktivity z hodinek → záznamy v appce. Co je v appce zapsané ručně, se nezdvojí, jen se doplní tep.
import { CARDIO } from './cardio.js'
import { newId } from './templates.js'

const TYPES = [
  [/strength|weight|core|calisthenics|press|deadlift|pulldown|curl|lunge|plank|crunch|situp|raise|extension/, 'strength'],
  [/treadmill|indoor_running|virtual_run/, 'treadmill'],
  [/run/, 'run'],
  [/walk|hik|mountaineer|snowshoe/, 'walk'],
  [/cycl|bik|ride/, 'bike'],
  [/swim/, 'swim'],
  [/hiit|cardio|interval|training|boxing|jump_rope|elliptical|stair|rowing|climb|obstacle/, 'hiit'],
  [/yoga|pilates|stretch|breath|mobility|flexib|cooldown|recovery|barre|taichi/, 'stretch'],
]
// Hodinky zapisují i odpočinek, ten do tréninků nepatří
const NOT_TRAINING = /sauna|vířivk|whirlpool|jacuzzi/i

export const garminType = (t) => TYPES.find(([re]) => re.test(String(t).toLowerCase()))?.[1] || 'other'
// Záznam z hodinek: z Garminu přes schránku, nebo ze souboru a z telefonu
export const fromWatch = (s) => s.src === 'garmin' || s.src === 'hodinky'
export const hasWatch = (s) => !!(s.settings.garminKey || s.settings.box || s.settings.health || s.sessions.some((x) => !x.deleted && (fromWatch(x) || x.garmin)))
// Posilovna jen z hodinek: čas a tep jsou, cviky chybí
export const bareGym = (x) => x.kind === 'strength' && !x.deleted && fromWatch(x) && !x.items?.length

const n = (v, digits = 0) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v) * 10 ** digits) / 10 ** digits : null)

// { id, t, n, s: "2026-12-20 09:38:38" (místní čas), d: sekundy, m: metry, hr, max, up, kcal }
export function toSession(a) {
  const [date, time = '12:00:00'] = String(a.s || '').split(/[ T]/)
  const start = new Date(`${date}T${time.slice(0, 8)}`).getTime()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(start) || !(Number(a.d) >= 60)) return null
  if (NOT_TRAINING.test(a.n) || /breath|meditat|nap|mindandbody/i.test(a.t)) return null
  // Túra zapnutá v hodinkách jako běh v terénu je pořád túra
  const type = /turisti|túra/i.test(a.n) ? 'walk' : garminType(a.t)
  const other = a.src === 'hodinky'
  const base = { id: `${other ? 'w' : 'g'}${a.id}`, src: other ? 'hodinky' : 'garmin', name: String(a.n || '').trim().slice(0, 60), date, start, dur: Math.round(a.d), note: '', rpe: null, hr: n(a.hr), hrMax: n(a.max), kcal: n(a.kcal), updatedAt: start }
  if (type === 'strength') return { ...base, kind: 'strength', name: base.name || 'Silový trénink', env: 'g', items: [] }
  const km = n(a.m / 1000, 2)
  return { ...base, kind: 'cardio', name: base.name || CARDIO[type]?.name || 'Aktivita', cardio: { type, min: n(a.d / 60, 1), km: km >= 0.1 ? km : null, hr: base.hr, elev: n(a.up) } }
}

const HOUR = 3600e3
const overlaps = (a, b) => {
  const ea = a.start + (a.dur || 0) * 1000
  const eb = b.start + (b.dur || 0) * 1000
  return a.date === b.date && (Math.min(ea, eb) - Math.max(a.start, b.start) > 0 || Math.abs(a.start - b.start) < HOUR / 2)
}

// Tutéž aktivitu může poslat Garmin, Apple Zdraví i soubor. Pozná se podle začátku a délky.
const twin = (s, g) => {
  if (s.kind && s.kind !== g.kind) return false
  if (Math.abs(s.start - g.start) > 3 * 60e3) return false
  if (s.deleted) return /^[gw]/.test(s.id)
  return fromWatch(s) && Math.abs((s.dur || 0) - g.dur) <= Math.max(300, 0.15 * Math.max(s.dur || 0, g.dur))
}

const enrich = (mine, g, now) => ({
  ...mine,
  garmin: g.id,
  hr: mine.hr || g.hr,
  hrMax: mine.hrMax || g.hrMax,
  kcal: mine.kcal || g.kcal,
  ...(mine.cardio ? { cardio: { ...mine.cardio, km: mine.cardio.km || g.cardio?.km || null, hr: mine.cardio.hr || g.hr, elev: mine.cardio.elev || g.cardio?.elev || null } } : {}),
  updatedAt: now,
})

// Sloučí nové aktivity do záznamů. Vrací nový seznam a počty.
export function mergeActivities(sessions, activities, now = Date.now()) {
  const list = [...sessions]
  const known = new Set(list.flatMap((s) => [s.id, s.garmin].filter(Boolean)))
  let added = 0
  let paired = 0
  for (const g of activities.map(toSession).filter(Boolean).sort((a, b) => a.start - b.start)) {
    if (known.has(g.id)) continue
    known.add(g.id)
    if (list.some((s) => twin(s, g) || (s.garmin && !s.deleted && s.kind === g.kind && overlaps(s, g)))) continue
    const i = list.findIndex((s) => !s.deleted && !fromWatch(s) && !s.garmin && s.kind === g.kind && overlaps(s, g))
    if (i >= 0) {
      list[i] = enrich(list[i], g, now)
      paired++
    } else {
      list.push(g)
      added++
    }
  }
  // Trénink zapsaný v appce až po příjmu z hodinek: spárovat zpětně
  for (const [i, s] of list.entries()) {
    if (s.deleted || fromWatch(s) || s.garmin) continue
    const j = list.findIndex((g) => fromWatch(g) && !g.deleted && g.kind === s.kind && !(g.items?.length) && overlaps(s, g))
    if (j < 0) continue
    const g = list[j]
    list[i] = enrich(s, g, now)
    list[j] = { id: g.id, start: g.start, date: g.date, deleted: true, updatedAt: now }
    paired++
  }
  return { sessions: list.sort((a, b) => a.start - b.start), added, paired }
}

export const mergeVo2 = (list = [], points = []) => {
  const byDate = new Map(list.map((x) => [x.date, x]))
  for (const p of points) if (/^\d{4}-\d{2}-\d{2}$/.test(p?.date) && n(p.v, 1)) byDate.set(p.date, { id: `v${p.date}`, date: p.date, v: n(p.v, 1), updatedAt: byDate.get(p.date)?.v === n(p.v, 1) ? byDate.get(p.date).updatedAt : Date.now() })
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

// Odpovědi přímo z Garmin Connect → stejný tvar jako zásilka ze schránky, takže se nic nezdvojí
export function fromConnect({ activities, zones, vo2, hrv }) {
  const list = (x) => (Array.isArray(x) ? x.filter(Boolean) : [])
  const int = (v) => (Number(v) > 0 ? Math.round(Number(v)) : undefined)
  const z = ['RUNNING', 'DEFAULT'].map((sport) => list(zones).find((x) => x.sport === sport && x.zone1Floor > 0)).find(Boolean) || list(zones).find((x) => x.zone1Floor > 0)
  return {
    from: 'garmin',
    activities: list(activities).filter((a) => a.activityId && a.startTimeLocal).map((a) => ({
      id: a.activityId, t: a.activityType?.typeKey || 'other', n: a.activityName || '', s: String(a.startTimeLocal).replace('T', ' ').slice(0, 19),
      d: int(a.duration ?? a.elapsedDuration), m: int(a.distance), hr: int(a.averageHR), max: int(a.maxHR), up: int(a.elevationGain), kcal: int(a.calories),
    })),
    vo2: list(vo2).map((x) => x.generic || x).filter((x) => x.calendarDate && (x.vo2MaxPreciseValue || x.vo2MaxValue)).map((x) => ({ date: x.calendarDate, v: x.vo2MaxPreciseValue || x.vo2MaxValue })),
    ...(z ? { zones: { z: [1, 2, 3, 4, 5].map((i) => z[`zone${i}Floor`]), max: z.maxHeartRateUsed || null } } : {}),
    hrv: list(hrv?.hrvSummaries || hrv).filter((x) => x.calendarDate).map((x) => ({ date: x.calendarDate, night: int(x.lastNightAvg), week: int(x.weeklyAvg), status: x.status || null })),
  }
}

// Noční HRV výrazně pod týdenním průměrem, nebo celý týden pod běžným pásmem = dnes nepřidávat
export function hrvAdvice(hrv, today) {
  const x = (hrv || []).find((y) => y.date === today)
  if (!x?.night) return null
  if (x.week - x.night > 10) return { date: today, level: 'easy', title: 'Noční HRV je níž než obvykle', text: `${x.night} ms, týdenní průměr máš ${x.week} ms.` }
  if (x.status === 'LOW' || x.status === 'POOR') return { date: today, level: 'easy', title: 'HRV je celý týden níž', text: `Průměr ${x.week || x.night} ms je pod tvým běžným pásmem.` }
  return null
}

// Zkontroluje text vložený na stránce /pomocnik. Vrací { parcel, skipped } nebo { error }.
export function readParcel(text) {
  let d
  try {
    d = JSON.parse(text)
  } catch (e) {
    return { error: `Data nejsou platný JSON: ${e.message}` }
  }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return { error: 'Data musí být objekt, například { "activities": [] }.' }
  const all = d.activities ?? []
  if (!Array.isArray(all) || !Array.isArray(d.vo2 ?? [])) return { error: 'Položky activities a vo2 musí být seznamy.' }
  if (all.some((a) => !a?.id || !/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(a.s))) return { error: 'Každá aktivita potřebuje id a začátek s ve tvaru 2026-12-20 09:38:38.' }
  if (d.advice && !(/^\d{4}-\d{2}-\d{2}$/.test(d.advice.date) && d.advice.text)) return { error: 'Rada advice potřebuje date a text.' }
  if (d.zones && !(d.zones.z?.length === 5 && d.zones.max)) return { error: 'Zóny zones potřebují pět spodních hranic z a max.' }
  if (!all.length && !d.vo2?.length && !d.advice && !d.zones && !d.race) return { error: 'V datech nic není.' }
  const activities = all.filter(toSession)
  return { parcel: { ...d, activities }, skipped: all.length - activities.length }
}

// Co ještě nikdo nevyzvedl, k tomu se nová zásilka přidá
export function mergeParcel(old, data) {
  const by = (key, a = [], b = []) => [...new Map([...a, ...b].map((x) => [x[key], x])).values()]
  const newest = (list, key) => list.sort((a, b) => String(a[key]).localeCompare(String(b[key]))).slice(-400)
  return { ...old, ...data, v: 1, activities: newest(by('id', old?.activities, data.activities), 's'), vo2: newest(by('date', old?.vo2, data.vo2), 'date') }
}

export const newTest = (test, date, v) => ({ id: newId(), test, date, v, updatedAt: Date.now() })
