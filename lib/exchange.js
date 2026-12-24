// Export a import tréninků (listy podle roadmapy)
import { exerciseHistory, liveSessions, personalRecords, sessionVolume, weekSummary } from './engine.js'
import { ENVS, fallbackExercise, findByName, MUSCLES, muscleName, normalize } from './exercises.js'
import { dayKey, isoWeek, weekStart } from './dates.js'
import { pace, parseNum } from './format.js'
import { CARDIO } from './cardio.js'
import { newId } from './templates.js'
import { D, readXlsx, serialToDate, writeXlsx } from './xlsx.js'

const exOf = (map, id) => map[id] || fallbackExercise(id)
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d

export function exportWorkbook(state, map) {
  const sessions = liveSessions(state.sessions)
  const sets = [['Datum', 'Trénink', 'Cvik', 'Série', 'Opakování', 'Váha (kg)', 'Objem', 'Jednotka', 'Prostředí', 'Poznámka']]
  const cardio = [['Datum', 'Aktivita', 'Minuty', 'Km', 'Tempo', 'Průměrný tep', 'Převýšení (m)', 'Poznámka']]
  for (const s of sessions) {
    if (s.kind === 'cardio') {
      const c = s.cardio
      cardio.push([D(s.date), CARDIO[c.type]?.name || s.name, c.min, c.km || null, pace(c.min, c.km), c.hr || null, c.elev || null, s.note])
      continue
    }
    if (!s.items.length) cardio.push([D(s.date), s.name, round(s.dur / 60), null, null, s.hr || null, null, s.note])
    for (const it of s.items) {
      const ex = exOf(map, it.ex)
      it.sets.forEach((x, i) => sets.push([D(s.date), s.name, ex.n, i + 1, x.n, Number(x.kg) || 0, ex.t === 'w' || ex.t === 'b' ? round(x.kg * x.n) : null, { t: 'sekundy', d: 'metry' }[ex.t] || 'opakování', ENVS[s.env]?.name || '', i === 0 ? s.note : '']))
    }
  }
  const prs = [['Cvik', 'Partie', 'Rekord (kg)', 'Opakování u rekordu', '1. trénink (kg)', 'Nárůst (kg)', 'Nárůst (%)', 'Datum rekordu', 'Počet tréninků']]
  for (const r of personalRecords(sessions, map)) prs.push([r.ex.n, muscleName(r.ex), Number(r.best.kg) || 0, r.best.n, Number(r.first.kg) || 0, r.byKg ? round(r.gain, 2) : null, r.byKg ? r.pct : null, D(r.date), r.count])
  const weeks = [['Týden', 'Od pondělí', 'Tréninků', 'Objem (kg)', 'Čas (min)', 'Průměrný objem na trénink', 'Km']]
  for (const w of [...new Set(sessions.map((s) => weekStart(s.date)))].sort()) {
    const s = weekSummary(sessions, map, w)
    const strength = s.days.flatMap((d) => d.sessions).filter((x) => x.kind === 'strength').length
    const { year, week } = isoWeek(w)
    weeks.push([`${week}/${year}`, D(w), s.count, round(s.volume), Math.round(s.sec / 60), strength ? round(s.volume / strength) : null, s.km ? round(s.km, 2) : null])
  }
  const body = [['Datum', 'Váha (kg)'], ...state.weights.filter((w) => !w.deleted).sort((a, b) => a.date.localeCompare(b.date)).map((w) => [D(w.date), w.kg])]
  return writeXlsx([
    { name: 'Tréninky', rows: sets, widths: [13, 22, 38, 8, 12, 11, 10, 12, 13, 40] },
    { name: 'Osobní rekordy', rows: prs, widths: [38, 18, 13, 20, 16, 13, 13, 15, 15] },
    { name: 'Týdenní souhrny', rows: weeks, widths: [12, 14, 11, 13, 12, 26, 9] },
    { name: 'Kardio', rows: cardio, widths: [13, 20, 9, 9, 12, 14, 15, 40] },
    { name: 'Tělesná váha', rows: body, widths: [13, 12] },
  ])
}

export function templateWorkbook(map) {
  const names = Object.values(map).map((e) => e.n).sort((a, b) => a.localeCompare(b, 'cs'))
  const today = dayKey()
  return writeXlsx([
    {
      name: 'Import',
      rows: [
        ['Datum', 'Trénink', 'Cvik', 'Série', 'Opakování', 'Váha (kg)', 'Prostředí', 'Poznámka'],
        [D(today), 'VZOR – smaž', 'Bench press', 1, 8, 60, 'Posilovna', ''],
        [D(today), 'VZOR – smaž', 'Bench press', 2, 8, 60, 'Posilovna', ''],
        [D(today), 'VZOR – smaž', 'Plank', 1, 45, 0, 'Doma', 'U výdrží piš sekundy, u vzdáleností metry'],
      ],
      widths: [13, 22, 38, 8, 12, 11, 13, 44],
      lists: [{ range: 'C2:C2000', source: `Cviky!$A$2:$A$${names.length + 1}` }, { range: 'G2:G2000', source: '"Posilovna,Doma,Venku"' }],
    },
    { name: 'Cviky', rows: [['Cvik'], ...names.map((n) => [n])], widths: [44] },
  ])
}

const COLS = {
  datum: 'date', trenink: 'name', cvik: 'ex', serie: 'set', opakovani: 'n', repy: 'n', reps: 'n', 'vaha kg': 'kg', vaha: 'kg', prostredi: 'env', poznamka: 'note',
}
const ENV_BY_NAME = { posilovna: 'g', doma: 'h', venku: 'o' }

export function parseDate(v) {
  if (typeof v === 'number') return v > 30000 && v < 80000 ? serialToDate(v) : null
  const s = String(v || '').trim()
  const cz = s.match(/^(\d{1,2})\s*\.\s*(\d{1,2})\s*\.\s*(\d{4})$/)
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  const [y, m, d] = cz ? [cz[3], cz[2], cz[1]] : iso ? iso.slice(1) : []
  if (!y) return null
  const date = new Date(Number(y), Number(m) - 1, Number(d), 12)
  return date.getMonth() === Number(m) - 1 && date.getDate() === Number(d) ? dayKey(date) : null
}

export function parseImport(bytes, state, map, today = dayKey()) {
  const sheets = readXlsx(bytes)
  const pick = sheets
    .map((s) => ({ s, head: (s.rows[0] || []).map((h) => COLS[normalize(h)]) }))
    .find(({ head }) => ['date', 'ex', 'n'].every((k) => head.includes(k)))
  if (!pick) throw new Error('V souboru chybí sloupce Datum, Cvik a Opakování. Použij šablonu z appky.')

  const errors = []
  const custom = []
  const known = { ...map }
  const groups = new Map()
  let added = 0
  let duplicates = 0

  // Kolik sérií už daný den a cvik v appce má
  const live = liveSessions(state.sessions)
  const existing = (ex, date) => exerciseHistory(live, ex).filter((h) => h.date === date).reduce((a, h) => a + h.sets.length, 0)
  const have = new Map()

  pick.s.rows.slice(1).forEach((r, i) => {
    const line = i + 2
    const v = {}
    pick.head.forEach((k, c) => k && (v[k] = r[c]))
    if (!Object.values(v).some((x) => x !== undefined && x !== '')) return
    if (/^vzor/i.test(String(v.name || ''))) return
    const date = parseDate(v.date)
    const n = parseNum(v.n)
    const kg = v.kg === undefined || v.kg === '' ? 0 : parseNum(v.kg)
    const name = String(v.ex || '').trim().slice(0, 60)
    if (!date) return void errors.push(`Řádek ${line}: datum napiš jako 15. 2. 2026.`)
    if (date > today) return void errors.push(`Řádek ${line}: datum je v budoucnosti.`)
    if (!name) return void errors.push(`Řádek ${line}: chybí cvik.`)
    if (n === null || n < 1 || n > 1000) return void errors.push(`Řádek ${line}: opakování musí být 1 až 1000.`)
    if (kg === null || kg < 0 || kg > 500) return void errors.push(`Řádek ${line}: váha musí být 0 až 500 kg.`)

    let ex = findByName(known, name)
    if (!ex) {
      ex = { id: 'c_' + newId(), n: name, m: 'full', t: kg > 0 ? 'w' : 'b', updatedAt: Date.now() }
      custom.push(ex)
      known[ex.id] = { env: 'gho', eq: 'ot', en: '', ...ex }
    }
    const k = `${date}|${ex.id}`
    if (!have.has(k)) have.set(k, { left: existing(ex.id, date) })
    if (have.get(k).left > 0) {
      have.get(k).left--
      duplicates++
      return
    }
    const title = String(v.name || '').trim().slice(0, 60) || 'Import'
    const gk = `${date}|${title}`
    if (!groups.has(gk)) groups.set(gk, { date, title, env: ENV_BY_NAME[normalize(v.env)] || 'g', items: new Map(), note: '' })
    const g = groups.get(gk)
    if (v.note && !g.note) g.note = String(v.note).slice(0, 300)
    if (!g.items.has(ex.id)) g.items.set(ex.id, [])
    g.items.get(ex.id).push({ kg, n: Math.round(n) })
    added++
  })

  const sessions = [...groups.values()].map((g, i) => ({
    id: newId() + i, kind: 'strength', name: g.title, env: g.env, date: g.date, start: new Date(`${g.date}T12:00:00`).getTime() + i, dur: 0,
    items: [...g.items].map(([ex, sets]) => ({ ex, sets })), note: g.note, rpe: null, updatedAt: Date.now(),
  }))
  return { sessions, custom, added, duplicates, errors, volume: sessions.reduce((a, s) => a + sessionVolume(s, known), 0) }
}
