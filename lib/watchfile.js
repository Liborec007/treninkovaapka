// Soubory z hodinek → aktivity ve stejném tvaru, v jakém chodí z Garminu: { id, t, n, s, d, m, hr, max, up, kcal }.
// Umí FIT, GPX, TCX, jejich ZIP nebo GZ, export z Apple Zdraví a ze Samsung Health. Všechno se čte v telefonu, nic se nikam neposílá.
import { gunzipSync, strFromU8, Unzip, UnzipInflate, unzipSync } from 'fflate'

const pad = (v) => String(v).padStart(2, '0')
export const localTime = (ms) => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
// Stejná aktivita ze dvou souborů dostane stejné číslo, takže se nezdvojí
const make = (start, a) => (Number.isFinite(start) && a.d >= 60 ? { id: `f${Math.round(start / 1000)}`, src: 'hodinky', s: localTime(start), ...a } : null)
const num = (v) => (v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined)

// ---- FIT: Garmin, Suunto, Coros, Polar, Wahoo ----

const FIT_SPORT = { 1: 'running', 2: 'cycling', 4: 'fitness', 5: 'swimming', 10: 'training', 11: 'walking', 12: 'skiing', 13: 'skiing', 15: 'rowing', 16: 'hiking', 17: 'hiking', 21: 'cycling', 31: 'climbing', 35: 'hiking', 47: 'boxing', 62: 'hiit' }
const FIT_SUB = { 1: 'treadmill_running', 3: 'trail_running', 14: 'rowing', 15: 'elliptical', 16: 'stair', 19: 'stretching', 20: 'strength_training', 26: 'cardio', 43: 'yoga', 44: 'pilates', 45: 'treadmill_running', 70: 'hiit' }

function fitValue(dv, pos, size, type, le) {
  const base = type & 0x1f
  if (base === 7) {
    const bytes = new Uint8Array(dv.buffer, dv.byteOffset + pos, size)
    const end = bytes.indexOf(0)
    return strFromU8(bytes.subarray(0, end < 0 ? size : end)) || undefined
  }
  if (base === 0 || base === 2 || base === 10 || base === 13) { const v = dv.getUint8(pos); return v === 0xff ? undefined : v }
  if ((base === 4 || base === 11) && size >= 2) { const v = dv.getUint16(pos, le); return v === 0xffff ? undefined : v }
  if ((base === 6 || base === 12) && size >= 4) { const v = dv.getUint32(pos, le); return v === 0xffffffff ? undefined : v }
  return undefined
}

export function parseFit(u8) {
  const out = []
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
  let from = 0
  while (from + 12 < u8.length && strFromU8(u8.subarray(from + 8, from + 12)) === '.FIT') {
    let pos = from + u8[from]
    const end = Math.min(u8.length, pos + dv.getUint32(from + 4, true))
    const defs = {}
    while (pos < end) {
      const h = u8[pos++]
      const local = h & 0x80 ? (h >> 5) & 3 : h & 15
      if (!(h & 0x80) && h & 0x40) {
        const le = u8[pos + 1] === 0
        const def = { le, n: dv.getUint16(pos + 2, le), fields: [], size: 0 }
        const count = u8[pos + 4]
        pos += 5
        for (let i = 0; i < count; i++, pos += 3) { def.fields.push([u8[pos], u8[pos + 1], u8[pos + 2]]); def.size += u8[pos + 1] }
        if (h & 0x20) { const dev = u8[pos++]; for (let i = 0; i < dev; i++, pos += 3) def.size += u8[pos + 1] }
        defs[local] = def
        continue
      }
      const def = defs[local]
      if (!def) throw new Error('poškozený FIT')
      if (def.n === 18) {
        const m = {}
        let p = pos
        for (const [id, size, type] of def.fields) { m[id] = fitValue(dv, p, size, type, def.le); p += size }
        const sport = FIT_SUB[m[6]] || FIT_SPORT[m[5]] || 'other'
        out.push(make((m[2] + 631065600) * 1000, { t: sport, n: m[110] || '', d: Math.round((m[8] ?? m[7] ?? 0) / 1000), m: m[9] ? Math.round(m[9] / 100) : undefined, hr: m[16], max: m[17], up: m[22], kcal: m[11] }))
      }
      pos += def.size
    }
    from = end + 2
  }
  return out.filter(Boolean)
}

// ---- GPX a TCX ----

const text = (s) => s.replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim()
const tag = (xml, name) => { const m = xml.match(new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([^<]*(?:<!\\[CDATA\\[[\\s\\S]*?\\]\\]>)?[^<]*)</`)); return m ? text(m[1].trim()) : undefined }
const attr = (el, name) => { const m = el.match(new RegExp(`\\b${name}="([^"]*)"`)); return m ? text(m[1]) : undefined }

// Nastoupané metry: drobné kmitání výškoměru pod 3 metry se nepočítá
const climb = (list) => {
  let ref = list[0]
  let up = 0
  for (const e of list) {
    if (e - ref > 3) { up += e - ref; ref = e } else if (ref - e > 3) ref = e
  }
  return Math.round(up)
}
const RAD = Math.PI / 180
const metres = (a, b) => {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)))
}
const heart = (list) => (list.length ? { hr: Math.round(list.reduce((a, b) => a + b, 0) / list.length), max: Math.max(...list) } : {})

export function parseGpx(xml) {
  return xml.split(/<trk\b/).slice(1).map((trk) => {
    const pts = []
    for (const m of trk.matchAll(/<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/g)) pts.push({ lat: num(attr(m[1], 'lat')), lon: num(attr(m[1], 'lon')), t: Date.parse(tag(m[2], 'time')), e: num(tag(m[2], 'ele')), hr: num(tag(m[2], 'hr')) })
    const timed = pts.filter((p) => Number.isFinite(p.t) && Number.isFinite(p.lat) && Number.isFinite(p.lon))
    if (timed.length < 2) return null
    let m = 0
    let d = 0
    for (let i = 1; i < timed.length; i++) {
      const dt = (timed[i].t - timed[i - 1].t) / 1000
      const step = metres(timed[i - 1], timed[i])
      m += step
      if (dt > 0 && (dt <= 120 || step / dt > 0.5)) d += dt // delší stání je pauza
    }
    return make(timed[0].t, { t: (tag(trk, 'type') || 'running').toLowerCase(), n: tag(trk.split('<trkseg')[0], 'name') || '', d: Math.round(d), m: Math.round(m), ...heart(timed.map((p) => p.hr).filter(Boolean)), up: climb(timed.map((p) => p.e).filter(Number.isFinite)) || undefined })
  }).filter(Boolean)
}

export function parseTcx(xml) {
  return [...xml.matchAll(/<Activity\b([^>]*)>([\s\S]*?)<\/Activity>/g)].map(([, head, body]) => {
    const laps = [...body.matchAll(/<Lap\b([^>]*)>([\s\S]*?)<\/Lap>/g)].map(([, h, x]) => {
      const sum = x.split(/<Track\b/)[0]
      const bpm = (name) => num((sum.match(new RegExp(`<${name}\\b[^>]*>\\s*<Value>(\\d+)`)) || [])[1])
      return { start: Date.parse(attr(h, 'StartTime')), d: num(tag(sum, 'TotalTimeSeconds')) || 0, m: num(tag(sum, 'DistanceMeters')) || 0, kcal: num(tag(sum, 'Calories')) || 0, hr: bpm('AverageHeartRateBpm'), max: bpm('MaximumHeartRateBpm') }
    })
    if (!laps.length) return null
    const all = (k) => laps.reduce((a, l) => a + l[k], 0)
    const withHr = laps.filter((l) => l.hr && l.d)
    const alt = [...body.matchAll(/<AltitudeMeters>([-\d.]+)</g)].map((m) => Number(m[1]))
    const sport = attr(head, 'Sport') || 'Other'
    return make(laps[0].start, {
      t: sport === 'Biking' ? 'cycling' : sport.toLowerCase(), n: '', d: Math.round(all('d')), m: Math.round(all('m')) || undefined, kcal: all('kcal') || undefined,
      hr: withHr.length ? Math.round(withHr.reduce((a, l) => a + l.hr * l.d, 0) / withHr.reduce((a, l) => a + l.d, 0)) : undefined,
      max: Math.max(0, ...laps.map((l) => l.max || 0)) || undefined, up: climb(alt) || undefined,
    })
  }).filter(Boolean)
}

// ---- Apple Zdraví: export.xml mívá stovky MB, proto se čte po kouscích ----

const MILES = 1609.344
const toMetres = (v, unit) => (num(v) === undefined ? undefined : Math.round(num(v) * ({ km: 1000, mi: MILES, m: 1, yd: 0.9144, ft: 0.3048, cm: 0.01 }[unit] ?? 1)))

function appleWorkout(el) {
  const head = el.slice(0, el.indexOf('>') + 1)
  const s = (attr(head, 'startDate') || '').slice(0, 19)
  const min = num(attr(head, 'duration'))
  const d = min === undefined ? undefined : Math.round(min * (attr(head, 'durationUnit') === 'hr' ? 3600 : attr(head, 'durationUnit') === 's' ? 1 : 60))
  if (!s || !(d >= 60)) return null
  const stat = {}
  for (const m of el.matchAll(/<WorkoutStatistics\b[^>]*>/g)) stat[(attr(m[0], 'type') || '').replace('HKQuantityTypeIdentifier', '')] = m[0]
  const meta = {}
  for (const m of el.matchAll(/<MetadataEntry\b[^>]*>/g)) meta[attr(m[0], 'key')] = attr(m[0], 'value')
  const far = Object.entries(stat).find(([k]) => k.startsWith('Distance'))?.[1]
  const energy = stat.ActiveEnergyBurned
  const [up, upUnit] = (meta.HKElevationAscended || '').split(' ')
  const kind = (attr(head, 'workoutActivityType') || '').replace('HKWorkoutActivityType', '').toLowerCase()
  const kcal = (v, unit) => (num(v) === undefined ? undefined : Math.round(num(v) / (unit === 'kJ' ? 4.184 : 1)))
  return {
    id: `f${Math.round(Date.parse(s.replace(' ', 'T')) / 1000)}`, src: 'hodinky', s,
    t: meta.HKIndoorWorkout === '1' && kind === 'running' ? 'treadmill_running' : kind, n: '', d,
    m: far ? toMetres(attr(far, 'sum'), attr(far, 'unit')) : toMetres(attr(head, 'totalDistance'), attr(head, 'totalDistanceUnit')),
    hr: num(attr(stat.HeartRate || '', 'average')) && Math.round(attr(stat.HeartRate, 'average')), max: num(attr(stat.HeartRate || '', 'maximum')) && Math.round(attr(stat.HeartRate, 'maximum')),
    up: toMetres(up, upUnit), kcal: energy ? kcal(attr(energy, 'sum'), attr(energy, 'unit')) : kcal(attr(head, 'totalEnergyBurned'), attr(head, 'totalEnergyBurnedUnit')),
  }
}

export function appleReader() {
  const activities = []
  const vo2 = new Map()
  let buf = ''
  let apple = false
  return {
    push(chunk) {
      buf += chunk
      if (!apple && buf.includes('<HealthData')) apple = true
      for (;;) {
        const w = buf.indexOf('<Workout ')
        const v = buf.indexOf('<Record type="HKQuantityTypeIdentifierVO2Max"')
        const at = w < 0 ? v : v < 0 ? w : Math.min(w, v)
        if (at < 0) { buf = buf.slice(-60); return }
        const close = buf.indexOf('>', at)
        if (close < 0) { buf = buf.slice(at); return }
        let end = close + 1
        if (at === w && buf[close - 1] !== '/') {
          end = buf.indexOf('</Workout>', close)
          if (end < 0) { buf = buf.slice(at); return }
          end += 10
        }
        const el = buf.slice(at, end)
        if (at === w) { const a = appleWorkout(el); if (a) activities.push(a) } else {
          const date = (attr(el, 'startDate') || '').slice(0, 10)
          const value = num(attr(el, 'value'))
          if (date && value) vo2.set(date, Math.round(value * 10) / 10)
        }
        buf = buf.slice(end)
      }
    },
    done: () => ({ apple, activities, vo2: [...vo2].map(([date, v]) => ({ date, v })).sort((a, b) => a.date.localeCompare(b.date)) }),
  }
}

// ---- Samsung Health: Nastavení, Stáhnout osobní údaje ----

const SAMSUNG = { 1001: 'walking', 1002: 'running', 9001: 'pilates', 9002: 'yoga', 10001: 'stretching', 10007: 'hiit', 11007: 'cycling', 13001: 'hiking', 13003: 'hiking', 13004: 'cycling', 14001: 'swimming', 15001: 'stair', 15002: 'strength_training', 15003: 'cycling', 15004: 'rowing', 15005: 'treadmill_running', 15006: 'elliptical' }
const csvLine = (line) => {
  const out = []
  for (const m of line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)) out.push(m[1].startsWith('"') ? m[1].slice(1, -1).replace(/""/g, '"') : m[1])
  return out
}

export function parseSamsung(csv) {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean)
  const at = lines.findIndex((l) => l.includes('exercise_type'))
  if (at < 0) return []
  const cols = csvLine(lines[at]).map((c) => c.split('.').at(-1))
  return lines.slice(at + 1).map((l) => {
    const v = csvLine(l)
    const get = (k) => v[cols.indexOf(k)]
    const code = Number(get('exercise_type'))
    const offset = (get('time_offset') || '').match(/([+-])(\d{2}):?(\d{2})/)
    const utc = Date.parse(`${(get('start_time') || '').replace(' ', 'T').slice(0, 19)}Z`)
    if (!Number.isFinite(utc)) return null
    const shift = offset ? (offset[1] === '-' ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3])) : -new Date(utc).getTimezoneOffset()
    const d = Math.round((num(get('duration')) || 0) / 1000)
    return d < 60 ? null : {
      id: `f${Math.round(utc / 1000)}`, src: 'hodinky', s: new Date(utc + shift * 60e3).toISOString().slice(0, 19).replace('T', ' '),
      t: SAMSUNG[code] || (code > 10001 && code < 10028 ? 'strength_training' : 'other'), n: get('title') || '', d,
      m: Math.round(num(get('distance')) || 0) || undefined, hr: Math.round(num(get('mean_heart_rate')) || 0) || undefined, max: Math.round(num(get('max_heart_rate')) || 0) || undefined, up: Math.round(num(get('altitude_gain')) || 0) || undefined, kcal: Math.round(num(get('calorie')) || 0) || undefined,
    }
  }).filter(Boolean)
}

// ---- Vstup: jeden nebo víc souborů, i celý ZIP ----

function parseOne(name, u8) {
  if (u8[0] === 0x1f && u8[1] === 0x8b) return parseOne(name.replace(/\.gz$/i, ''), gunzipSync(u8))
  if (strFromU8(u8.subarray(8, 12)) === '.FIT') return parseFit(u8)
  const xml = strFromU8(u8)
  if (/exercise_type/.test(xml.slice(0, 4000))) return parseSamsung(xml)
  if (xml.includes('<TrainingCenterDatabase')) return parseTcx(xml)
  if (xml.includes('<gpx')) return parseGpx(xml)
  throw new Error('neznámý soubor')
}

const USEFUL = /\.(fit|gpx|tcx)(\.gz)?$|com\.samsung\.(s?health)\.exercise\.\d+\.csv$|\.zip$/i

async function readZip(file, add, onProgress) {
  const reader = appleReader()
  let routes = []
  let failed = null
  const unzip = new Unzip((entry) => {
    const xml = /\.xml$/i.test(entry.name) && !/cda/i.test(entry.name)
    if (!xml && !USEFUL.test(entry.name)) return
    const dec = new TextDecoder()
    const parts = []
    entry.ondata = (err, chunk, final) => {
      if (err) { failed = err; return }
      if (xml) return reader.push(dec.decode(chunk, { stream: !final }))
      parts.push(chunk)
      if (!final) return
      const all = new Uint8Array(parts.reduce((a, p) => a + p.length, 0))
      let at = 0
      for (const p of parts) { all.set(p, at); at += p.length }
      try {
        const list = /\.zip$/i.test(entry.name) ? Object.entries(unzipSync(all, { filter: (f) => USEFUL.test(f.name) && !/\.zip$/i.test(f.name) })).flatMap(([n, b]) => parseOne(n, b)) : parseOne(entry.name, all)
        if (/\.gpx/i.test(entry.name)) routes = routes.concat(list)
        else add(list)
      } catch { /* jeden vadný soubor nezastaví ostatní */ }
    }
    entry.start()
  })
  unzip.register(UnzipInflate)
  const stream = file.stream().getReader()
  let read = 0
  for (;;) {
    const { done, value } = await stream.read()
    if (done) break
    read += value.length
    unzip.push(value, false)
    onProgress?.(read / file.size)
    await new Promise((r) => setTimeout(r)) // ať se mezitím hýbe obrazovka
  }
  unzip.push(new Uint8Array(0), true)
  if (failed) throw failed
  const health = reader.done()
  add(health.activities, health.vo2)
  if (!health.activities.length) add(routes) // trasy v exportu ze Zdraví jsou jen kopie tréninků
}

export async function readWatchFiles(files, onProgress) {
  const found = new Map()
  const vo2 = new Map()
  const bad = []
  const add = (list, points = []) => {
    for (const a of list) if (!found.has(a.id) || JSON.stringify(a).length > JSON.stringify(found.get(a.id)).length) found.set(a.id, a)
    for (const p of points) vo2.set(p.date, p)
  }
  for (const file of files) {
    const before = found.size
    try {
      const head = new Uint8Array(await file.slice(0, 4).arrayBuffer())
      if (head[0] === 0x50 && head[1] === 0x4b) await readZip(file, add, onProgress)
      else if (/\.xml$/i.test(file.name)) {
        const reader = appleReader()
        const dec = new TextDecoder()
        const stream = file.stream().getReader()
        for (let read = 0; ; ) {
          const { done, value } = await stream.read()
          if (done) break
          reader.push(dec.decode(value, { stream: true }))
          onProgress?.((read += value.length) / file.size)
        }
        const r = reader.done()
        add(r.activities, r.vo2)
      } else add(parseOne(file.name, new Uint8Array(await file.arrayBuffer())))
      if (found.size === before && !vo2.size) bad.push(file.name)
    } catch {
      bad.push(file.name)
    }
  }
  return { activities: [...found.values()].sort((a, b) => a.s.localeCompare(b.s)), vo2: [...vo2.values()].sort((a, b) => a.date.localeCompare(b.date)), bad }
}
