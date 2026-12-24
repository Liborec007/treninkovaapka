// Příprava na překážkový závod. Z data závodu spočítá fáze a pro každý týden určí běhy i zátěž v posilovně.
import { addDays, dayKey, diffDays, dow, weekStart } from './dates.js'
import { dayMinutes, newId, planFromTemplate, TEMPLATES } from './templates.js'

export const RACES = {
  sprint: { name: 'Spartan Sprint', km: 5, obstacles: 20, long: 0.55 },
  super: { name: 'Spartan Super', km: 10, obstacles: 25, long: 0.75 },
  beast: { name: 'Spartan Beast', km: 21, obstacles: 30, long: 1 },
}

export const PHASES = {
  base: { short: 'Základ', name: 'Základ a kondice', text: 'Lehké běhy, jedny intervaly týdně a základ síly.' },
  power: { short: 'Síla', name: 'Síla a práh', text: 'Těžké hlavní cviky na 4 až 6 opakování, delší úseky na prahu.' },
  ocr: { short: 'Překážky', name: 'Kopce a překážky', text: 'Nošení, úchop, burpees a dlouhé běhy s převýšením.' },
  peak: { short: 'Vrchol', name: 'Vrchol a ladění', text: 'Zkoušky závodu, potom méně objemu a víc odpočinku.' },
  race: { short: '', name: 'Závodní týden', text: 'Už jen lehce. Síla se teď nezíská, ale únava ano.' },
}
const ORDER = ['base', 'power', 'ocr', 'peak']

const r5 = (v) => Math.round(v / 5) * 5
const between = (a, b, p) => a + (b - a) * p

// Kolik týdnů má která fáze, počítáno od závodu zpátky
export function phaseSizes(total) {
  const rest = Math.max(0, total - 1)
  if (rest >= 24) return { base: rest - 24, power: 8, ocr: 8, peak: 8 }
  const peak = Math.min(rest, Math.max(2, Math.round(rest / 3)))
  const ocr = Math.round((rest - peak) / 2)
  return { base: 0, power: rest - peak - ocr, ocr, peak }
}

export const raceTotal = (race) => Math.max(1, 1 + Math.round(diffDays(weekStart(race.start), weekStart(race.date)) / 7))

// Kde v přípravě je týden s tímhle datem. Mimo přípravu vrací null.
export function raceWeek(race, date = dayKey()) {
  if (!race) return null
  const from = weekStart(date)
  const no = 1 + Math.round(diffDays(weekStart(race.start), from) / 7)
  const total = raceTotal(race)
  if (no < 1 || no > total) return null
  const base = { no, total, from, to: addDays(from, 6), daysLeft: diffDays(date, race.date) }
  if (no === total) return { ...base, phase: 'race', i: 0, len: 1, p: 1, deload: false }
  const sizes = phaseSizes(total)
  let before = 0
  for (const phase of ORDER) {
    const len = sizes[phase]
    if (no <= before + len) {
      const i = no - before - 1
      const last = i === len - 1
      return { ...base, phase, i, len, p: len > 2 ? Math.min(1, i / (len - 2)) : 1, deload: last && len > 2, tests: last && len > 2 }
    }
    before += len
  }
  return null
}

// ---- Běhy ----

const WARM = '15 min rozklus, '
const COOL = ', 10 min výklus.'
const TEST = { min: 45, name: 'Test: 20 minut', note: `${WARM}20 min v kuse co nejrychleji rovnoměrně, zapiš si kilometry${COOL}` }

const KEY = {
  base: [
    [50, '5× 3 min v Z5, mezi nimi 2 min klus'], [55, '6× 3 min v Z5, mezi nimi 2 min klus'], [55, '4× 4 min v Z5, mezi nimi 3 min klus'], [60, '5× 4 min v Z5, mezi nimi 3 min klus'],
    [55, '3 bloky po 8× 30 s naplno a 15 s klus, mezi bloky 3 min'], [60, '4× 5 min v Z5, mezi nimi 3 min klus'], [60, '5× 4 min v Z5, mezi nimi 2 a půl min klus'],
  ],
  power: [
    [60, '3× 10 min v Z4, mezi nimi 3 min klus'], [55, '6× 60 s svižně do kopce a zpět klus, potom 15 min v Z4'], [65, '3× 12 min v Z4, mezi nimi 3 min klus'], [60, '8× 60 s svižně do kopce a zpět klus, potom 15 min v Z4'],
    [60, '2× 15 min v Z4, mezi nimi 4 min klus'], [65, '8× 60 s svižně do kopce a zpět klus, potom 2× 10 min v Z4'], [70, '2× 20 min v Z4, mezi nimi 5 min klus'],
  ],
}

const PEAK = [
  { key: [55, 'Intervaly', '6× 3 min v Z5, mezi nimi 2 min klus'], long: [150] },
  { key: [40, 'Lehký běh s burpees', null, 'Celé v Z2, každých 8 minut 10 burpees.'], long: [120, 12] },
  { key: [60, 'Intervaly', '5× 4 min v Z5, mezi nimi 3 min klus'], long: [165] },
  { key: [40, 'Lehký běh s burpees', null, 'Celé v Z2, každých 8 minut 10 burpees.'], long: [150, 15] },
  { key: [55, 'Kopce', '10× 60 s svižně do kopce, dolů klus'], long: [150] },
  { key: [40, 'Lehký běh', null, 'Celé v Z2, šetři nohy na víkend.'], long: [180, 18] },
  { key: [45, 'Krátké intervaly', '4× 3 min v Z5, mezi nimi 2 min klus'], long: [90] },
  { key: [35, 'Svižné úseky', '3× 3 min v Z4, mezi nimi 2 min klus'], long: [60] },
]

function run(role, w, race) {
  const { phase, i, len, p, deload } = w
  const long = RACES[race.kind]?.long || 1
  if (phase === 'race') return { name: 'Rozběhání', min: 25, note: '20 min úplně lehce v Z1 až Z2 a 4 svižné rovinky.' }

  if (role === 'easy') {
    if (deload) return { name: 'Lehký běh', min: 35, note: 'Odlehčený týden, celé v Z2.' }
    if (phase === 'base') return { name: 'Lehký běh', min: r5(between(45, 60, p)), note: `Celé v Z2, na závěr ${Math.round(between(6, 10, p))}× 10 s sprint do kopce a zpět chůzí.` }
    if (phase === 'power') return { name: 'Lehký běh', min: r5(between(45, 60, p)), note: 'Celé v Z2, nejlíp v terénu.' }
    if (phase === 'ocr') return { name: 'Lehký běh', min: r5(between(50, 60, p)), note: 'Celé v Z2, dvakrát během běhu 20 burpees.' }
    return { name: 'Lehký běh', min: r5(between(50, 40, p)), note: 'Celé v Z2.' }
  }

  if (phase === 'peak') {
    const x = PEAK[Math.max(0, PEAK.length - len) + i]
    if (role === 'key') return { name: x.key[1], min: x.key[0], note: x.key[3] || WARM + x.key[2] + COOL }
    const min = r5(x.long[0] * long)
    if (x.long[1]) return { name: 'Zkouška závodu', min, note: `${Math.max(4, Math.round(x.long[1] * long))} km v terénu. Každé 2 km jedna stanice: 15 burpees, 60 m nošení, výstupy na lavičku nebo vis.` }
    return { name: 'Dlouhý běh v terénu', min, note: 'V Z2, co nejvíc převýšení. Vyzkoušej jídlo a boty na závod.' }
  }

  if (role === 'key') {
    if (deload) return TEST
    if (phase === 'ocr') {
      if (i % 2) return { name: 'Běh s překážkami', min: 60, note: `${WARM}5× 1 km svižně, po každém 15 burpees a 50 m nošení${COOL}` }
      return { name: 'Kopce', min: 60, note: `${WARM}${Math.round(between(8, 12, p))}× 90 s svižně do kopce, dolů klus${COOL}` }
    }
    const list = KEY[phase]
    const [min, text] = list[Math.min(list.length - 1, len > 8 ? i : Math.max(0, list.length - (len - 1)) + i)]
    return { name: phase === 'base' ? 'Intervaly' : 'Práh a kopce', min, note: WARM + text + COOL }
  }

  const [a, b, rest, note] = {
    base: [60, 90, 50, 'V Z2, do kopců klidně chůze. Posledních 10 minut můžeš přidat do Z3.'],
    power: [90, 120, 70, 'Terén s převýšením, celé v Z2. Do kopců klidně chůze.'],
    ocr: [120, 150, 80, 'Terén, převýšení aspoň 600 m. Celé v Z2, pij a jez jako na závodě.'],
  }[phase]
  return { name: 'Dlouhý běh v terénu', min: r5((deload ? rest : between(a, b, p)) * long), note: deload ? 'Odlehčený týden, celé v Z2.' : note }
}

// ---- Posilovna ----

const MAIN = new Set(['squat', 'deadlift', 'sldl', 'rdl', 'hipthrust', 'bench', 'ohp', 'pullup'])

function lift(it, w) {
  const { phase, p, deload } = w
  const out = { ...it }
  const main = MAIN.has(it.ex)
  if (phase === 'power') {
    if (main) Object.assign(out, { lo: 4, hi: 6, rest: Math.max(it.rest || 0, 150) })
    if (it.ex === 'deadhang') Object.assign(out, { lo: r5(between(40, 60, p)), hi: r5(between(60, 90, p)) })
  }
  if (phase === 'ocr') {
    if (main) Object.assign(out, { sets: Math.min(it.sets, 3), lo: 6, hi: 8, rest: 120 })
    else if (it.ex === 'farmer' || it.ex === 'sandbag') Object.assign(out, { lo: r5(between(60, 100, p)), hi: r5(between(60, 100, p)) })
    else if (it.ex === 'burpee') Object.assign(out, { lo: 15, hi: 20 })
    else if (it.ex === 'deadhang' || it.ex === 'towelhang') Object.assign(out, { lo: Math.round(it.lo * 1.4), hi: Math.round(it.hi * 1.4) })
    else if (it.lo >= 8 && it.lo < 12) Object.assign(out, { lo: 12, hi: 15, rest: it.rest === null ? 60 : it.rest })
  }
  if (phase === 'peak') {
    if (main) Object.assign(out, { sets: Math.min(it.sets, 3), lo: 4, hi: 6 })
    else out.sets = Math.min(it.sets, 2)
  }
  if (deload) out.sets = Math.max(2, Math.round(out.sets * 0.6))
  return out
}

const REST = { kind: 'rest', name: 'Volno' }
const firstStrength = (plan) => plan.days.findIndex((d) => d.kind === 'strength')

function tune(day, i, w, plan) {
  const race = plan.race
  if (w.phase === 'race') {
    const raceDay = dow(race.date)
    if (i === raceDay) return { kind: 'cardio', name: race.name, race: true, cardio: { type: 'run', min: Math.round((RACES[race.kind]?.km || 10) * 10), note: 'Dnes je to tady. Začni klidně, u překážek dýchej a mezi nimi jdi, kdykoli potřebuješ.' } }
    if (i > raceDay || i === raceDay - 1) return REST
    if (day.kind === 'strength') return i === firstStrength(plan) && raceDay - i >= 4 ? { ...day, name: 'Lehce celé tělo', items: day.items.slice(0, 4).map((it) => ({ ...it, sets: 2 })) } : REST
  }
  if (day.kind === 'cardio' && day.role) {
    const x = run(day.role, w, race)
    return { ...day, name: x.name, cardio: { ...day.cardio, min: x.min, note: x.note } }
  }
  if (day.kind === 'strength') return { ...day, items: day.items.map((it) => lift(it, w)) }
  return day
}

// Plán pro konkrétní týden. U běžného plánu je každý týden stejný, u přípravy na závod se mění.
export function planAt(plan, date = dayKey()) {
  if (!plan?.race) return plan
  const week = raceWeek(plan.race, date)
  return week ? { ...plan, week, days: plan.days.map((d, i) => tune(d, i, week, plan)) } : plan
}

// Předpis cviku, až na něj v plánu přijde řada. Příprava na závod ho po týdnech mění.
export function plannedNext(plan, from = dayKey()) {
  const out = {}
  for (let k = 0; plan && k < 14; k++) {
    const date = addDays(from, k)
    for (const it of planAt(plan, date).days[dow(date)]?.items || []) out[it.ex] ||= it
  }
  return out
}

export const weekMinutes = (plan, restDefault) => plan.days.reduce((a, d) => a + dayMinutes(d, restDefault), 0)

// Všechny týdny přípravy pro přehledový graf
export const raceWeeks = (plan, restDefault) =>
  Array.from({ length: raceTotal(plan.race) }, (_, k) => {
    const x = planAt(plan, addDays(weekStart(plan.race.start), 7 * k))
    return { ...x.week, min: weekMinutes(x, restDefault) }
  })

const ROLES = { 1: 'easy', 4: 'key', 6: 'long' }

export function racePlan({ kind, date, start = dayKey(), name }, level) {
  const base = planFromTemplate(TEMPLATES.find((t) => t.id === 'ocr'), level)
  return {
    ...base,
    id: newId(),
    name: name || RACES[kind].name,
    source: 'race',
    race: { kind, date, start: weekStart(start), name: name || RACES[kind].name },
    days: base.days.map((d, i) => (d.kind === 'cardio' ? { ...d, role: ROLES[i] } : d)),
  }
}

// ---- Testy ----

export const TESTS = [
  { id: 'run20', name: '20 minut běhu', unit: 'km', how: 'Rovina, co nejrychleji rovnoměrně', dec: true },
  { id: 'pullups', name: 'Shyby v kuse', unit: '×', how: 'Nadhmat, plný rozsah', goal: 10 },
  { id: 'hang', name: 'Vis na hrazdě', unit: 's', how: 'Kolik vydržíš', goal: 90 },
  { id: 'towel', name: 'Vis na ručníku', unit: 's', how: 'Ručník přes hrazdu', goal: 45 },
  { id: 'farmer', name: 'Farmářská chůze', unit: 'm', how: 'Dvě těžké činky bez položení', goal: 150 },
  { id: 'burpees', name: 'Burpees za 5 minut', unit: '×', how: 'Celý pohyb, hrudník na zem', goal: 70 },
]

// ---- Tepové zóny ----

const FEEL = ['', 'velmi lehce, klidně chůze', 'mluvíš v celých větách', 'mluvíš v krátkých větách', 'řekneš pár slov', 'naplno, nemluvíš']

export const zonesFromMax = (max) => ({ max, z: [0.5, 0.6, 0.7, 0.8, 0.9].map((k) => Math.round(max * k)) })

export function zoneRange(hr, n) {
  if (!hr?.z) return null
  return n === 5 ? `${hr.z[4]} a víc` : `${hr.z[n - 1]}–${hr.z[n] - 1}`
}

// Vysvětlí zóny zmíněné v textu, s tepy, když je appka zná
export const zoneHints = (text, hr) =>
  [...new Set([...String(text || '').matchAll(/Z([1-5])/g)].map((m) => Number(m[1])))].sort().map((n) => ({ n, text: zoneRange(hr, n) ? `${zoneRange(hr, n)} tepů` : FEEL[n] }))
