'use client'
// Stav appky. Všechno leží v telefonu (localStorage), takže appka jede i bez signálu.
import { useMemo, useSyncExternalStore } from 'react'
import { exerciseMap } from './exercises.js'
import { dayKey } from './dates.js'
import { advise, exerciseHistory, liveSessions, rangeFor, targetFor } from './engine.js'
import { mergeActivities, mergeVo2, newTest } from './garmin.js'
import { strain } from './load.js'
import { planAt, plannedNext, racePlan } from './race.js'
import { newId } from './templates.js'

export const KEY = 'treninkovaapka:v1'

export const defaults = () => ({
  v: 1,
  onboarded: false,
  profile: { name: '', level: 'beginner', goal: 'muscle', env: 'g', updatedAt: 0 },
  settings: { theme: 'auto', simple: true, rest: 90, sound: true, vibrate: true, awake: true, alarm: true, goals: {}, updatedAt: 0 },
  plan: null,
  planUpdatedAt: 0,
  lastPlan: null, // nahrazený plán, aby šel vrátit, jen v tomhle zařízení
  sessions: [],
  weights: [],
  vo2: [], // VO2max z hodinek
  tests: [], // výsledky testů při přípravě na závod
  advice: null, // rada na konkrétní den podle hodinek
  custom: [],
  active: null, // rozdělaný trénink, jen v tomhle zařízení
  sync: null, // { code, at, etag, error }
  garmin: null, // přístup do Garminu na 24 hodin, jen v tomhle zařízení (klíč je v settings.garminKey)
  coach: null, // poslední rozbor od AI
  dismissed: {},
})

let state = null
let saveFailed = false
const server = defaults()
const subs = new Set()

// Neúplný plán nebo rozdělaný trénink by shodil každou obrazovku, radši se vynechá
const wholePlan = (p) => (p?.days?.length === 7 && p.days.every(Boolean) ? p : null)
const wholeActive = (a) =>
  Array.isArray(a?.items)
    ? { ...a, focus: Math.max(0, Math.min(a.focus || 0, a.items.length - 1)), items: a.items.map((it) => ({ hint: {}, prev: [], sets: [], ...it })) }
    : null

export const hydrate = (raw) => {
  const base = defaults()
  const s = raw && typeof raw === 'object' ? raw : {}
  return {
    ...base,
    ...s,
    profile: { ...base.profile, ...s.profile },
    settings: { ...base.settings, ...s.settings, goals: { ...(s.settings?.goals || {}) } },
    sessions: Array.isArray(s.sessions) ? s.sessions : [],
    weights: Array.isArray(s.weights) ? s.weights : [],
    vo2: Array.isArray(s.vo2) ? s.vo2 : [],
    tests: Array.isArray(s.tests) ? s.tests : [],
    custom: Array.isArray(s.custom) ? s.custom : [],
    dismissed: s.dismissed || {},
    plan: wholePlan(s.plan),
    lastPlan: wholePlan(s.lastPlan),
    active: wholeActive(s.active),
  }
}

function read() {
  try {
    return hydrate(JSON.parse(localStorage.getItem(KEY)))
  } catch {
    return defaults()
  }
}

export function getState() {
  if (state === null) state = typeof window === 'undefined' ? server : read()
  return state
}

const emit = () => subs.forEach((f) => f())

export function setState(patch) {
  const cur = getState()
  const next = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch }
  if (next === cur) return
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    saveFailed = false
  } catch {
    saveFailed = true
  }
  emit()
}

export const isSaveFailed = () => saveFailed

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY || e.key === null) {
      state = read()
      emit()
    }
  })
}

const subscribe = (f) => {
  subs.add(f)
  return () => subs.delete(f)
}

export const watch = subscribe

// Plán pro týden s daným datem (příprava na závod se týden od týdne mění)
export const usePlan = (date) => {
  const { plan } = useStore()
  return useMemo(() => planAt(plan, date), [plan, date])
}
export const useStore = () => useSyncExternalStore(subscribe, getState, () => server)

const stamp = () => Date.now()

// Reakce na změnu dat, kterou má dostat i záloha
let onData = () => {}
export const onDataChange = (f) => {
  onData = f
}
const change = (fn) => {
  setState(fn)
  onData()
}

export const saveProfile = (p) => change((s) => ({ ...s, profile: { ...s.profile, ...p, updatedAt: stamp() } }))
export const saveSettings = (p) => change((s) => ({ ...s, settings: { ...s.settings, ...p, updatedAt: stamp() } }))
// Nahrazený plán se odloží, ať se k němu jde vrátit
const withPlan = (s, plan) => {
  const replaced = s.plan && s.plan.id !== plan?.id && s.plan.days.some((d) => d.kind !== 'rest')
  return { ...s, plan, lastPlan: replaced ? s.plan : s.lastPlan, planUpdatedAt: stamp() }
}
export const setPlan = (plan) => change((s) => withPlan(s, plan))
export const updatePlanDay = (i, day) =>
  change((s) => ({ ...s, plan: { ...s.plan, days: s.plan.days.map((d, j) => (j === i ? day : d)) }, planUpdatedAt: stamp() }))
export const finishOnboarding = () => setState({ onboarded: true })
export const dismiss = (key) => setState((s) => ({ ...s, dismissed: { ...s.dismissed, [key]: stamp() } }))

// ---- Trénink ----

export function buildItem(planItem, s = getState()) {
  const map = exerciseMap(s.custom)
  const ex = map[planItem.ex] || { id: planItem.ex, t: 'w', eq: 'ot', m: 'full' }
  const hist = exerciseHistory(s.sessions, planItem.ex)
  const hint = advise(ex, planItem, hist, { map, strain: strain(s) })
  return {
    uid: newId(),
    ex: planItem.ex,
    lo: planItem.lo,
    hi: planItem.hi,
    rest: planItem.rest ?? null,
    ss: planItem.ss ?? null,
    hint: { dir: hint.dir, text: hint.text, next: hint.next || null },
    prev: hist.at(-1)?.sets || [],
    sets: Array.from({ length: planItem.sets }, () => ({ kg: hint.kg, n: hint.n, done: false })),
  }
}

// Cvik, který si člověk vybral sám. Série se nepředepisují, jen se radí váha a počet podle minula.
export function freeItem(ex, s = getState()) {
  const hist = exerciseHistory(s.sessions, ex.id)
  const t = targetFor(ex, hist, plannedNext(s.plan)[ex.id])
  const r = advise(ex, t, hist, { map: exerciseMap(s.custom), strain: strain(s) })
  return {
    uid: newId(), ex: ex.id, lo: t.lo, hi: t.hi, rest: null, ss: null, free: true,
    hint: { dir: r.dir, text: hist.length ? r.text : '', next: r.next || null, kg: hist.length ? r.kg : null, n: hist.length ? r.n : null },
    prev: hist.at(-1)?.sets || [],
    sets: [],
  }
}

// Vybere cvik v rozjetém tréninku. Co už v něm je (i z plánu), v tom se pokračuje.
export const pickExercise = (ex) =>
  patchActive((a) => {
    let i = a.items.findIndex((it) => it.ex === ex.id)
    if (i < 0) i = a.items.push(freeItem(ex)) - 1
    a.focus = i
    a.picking = false
  })

// Zapíše série k vybranému cviku: napřed vyplní naplánované, pak přidává další
export const logSets = (sets) =>
  patchActive((a) => {
    const it = a.items[a.focus]
    const now = Date.now()
    for (const x of sets) {
      const open = it.sets.find((y) => !y.done)
      const done = { kg: Number(x.kg) || 0, n: Number(x.n) || 0, done: true, doneAt: now }
      if (open) Object.assign(open, done)
      else it.sets.push(done)
    }
    const rest = it.rest ?? getState().settings.rest
    a.restTotal = rest
    a.restEnd = rest > 0 && !a.past ? now + rest * 1000 : null
  })

// forDate = na který den byl trénink v plánu, může se cvičit i dřív
export function startWorkout(day, dayIdx = null, forDate = null) {
  const s = getState()
  setState({
    active: {
      picking: !day?.items?.length, // zjednodušený zápis se napřed zeptá, co se cvičí
      id: newId(),
      name: day?.name || 'Volný trénink',
      env: day?.env || s.profile.env,
      dayIdx,
      forDate,
      start: Date.now(),
      items: (day?.items || []).map((it) => buildItem(it, s)),
      focus: 0,
      restEnd: null,
      restTotal: 0,
    },
  })
}

// Cviky k tréninku, který zapsaly hodinky. Čas a tep už jsou, chybí jen co se cvičilo.
export const writeLater = (x) =>
  setState({ active: { id: x.id, past: true, picking: true, name: x.name, env: x.env || 'g', dayIdx: null, forDate: null, start: x.start, dur: x.dur, items: [], focus: 0, restEnd: null, restTotal: 0 } })

export const patchActive = (fn) =>
  setState((s) => {
    if (!s.active) return s
    const a = structuredClone(s.active)
    fn(a)
    return { ...s, active: a }
  })

export const discardWorkout = () => setState({ active: null })

export function finishWorkout() {
  const a = getState().active
  if (!a) return null
  const map = exerciseMap(getState().custom)
  const exOf = (id) => map[id] || { t: 'w' }
  const items = a.items
    .map((it) => {
      const sets = it.sets.filter((x) => x.done).map((x) => ({ kg: Number(x.kg) || 0, n: Number(x.n) || 0 }))
      if (!sets.length) return null
      // Bez plánu platí rozsah, který člověk opravdu dává. of = kolik sérií bylo v plánu, když jich udělal míň.
      const [lo, hi] = it.free && !it.prev.length ? rangeFor(exOf(it.ex), Math.max(...sets.map((x) => x.n))) : [it.lo, it.hi]
      return { ex: it.ex, lo, hi, ...(!it.free && sets.length < it.sets.length ? { of: it.sets.length } : {}), sets }
    })
    .filter(Boolean)
  if (!items.length) return null
  if (a.past && getState().sessions.some((x) => x.id === a.id && !x.deleted)) {
    change((s) => ({ ...s, active: null, sessions: s.sessions.map((x) => (x.id === a.id ? { ...x, items, updatedAt: stamp() } : x)) }))
    return a.id
  }
  // Trénink z plánu, ve kterém si člověk cvičil úplně něco jiného, plán nesplnil
  const own = a.dayIdx !== null && a.items.some((it) => !it.free) && a.items.every((it) => it.free || !it.sets.some((x) => x.done))
  // Když se zapomene ukončit, počítá se čas do poslední odškrtnuté série
  const lastDone = Math.max(...a.items.flatMap((it) => it.sets.map((x) => x.doneAt || 0)))
  const now = Date.now()
  const end = a.past ? a.start + a.dur * 1000 : lastDone && now - lastDone > 20 * 60e3 ? lastDone + 60e3 : now
  const session = {
    id: a.past ? newId() : a.id, kind: 'strength', name: own ? 'Posilovna' : a.name, env: a.env, dayIdx: own ? null : a.dayIdx, ...(a.forDate && !own ? { forDate: a.forDate } : {}),
    date: dayKey(new Date(a.start)), start: a.start, dur: Math.max(60, Math.round((end - a.start) / 1000)),
    items, note: '', rpe: null, updatedAt: stamp(),
  }
  change((s) => ({ ...s, sessions: [...s.sessions, session], active: null }))
  return session.id
}

export const saveSession = (session) =>
  change((s) => {
    const next = { ...session, updatedAt: stamp() }
    const has = s.sessions.some((x) => x.id === session.id)
    return { ...s, sessions: has ? s.sessions.map((x) => (x.id === session.id ? next : x)) : [...s.sessions, next] }
  })

const tomb = (id) => ({ id, deleted: true, updatedAt: stamp() })
export const deleteSession = (id) => change((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...tomb(id), start: x.start, date: x.date } : x)) }))

export const addCardio = ({ date, type, min, km, hr, elev, note, name, forDate }) => {
  const id = newId()
  const start = date === dayKey() ? Date.now() - min * 60e3 : new Date(`${date}T12:00:00`).getTime()
  change((s) => ({
    ...s,
    sessions: [...s.sessions, { id, kind: 'cardio', name, date, start, dur: Math.round(min * 60), cardio: { type, min, km, hr, elev }, note: note || '', rpe: null, ...(forDate ? { forDate } : {}), updatedAt: stamp() }],
  }))
  return id
}

// Jeden zápis na den. Oprava přepíše ten původní, jinak by se po spojení se zálohou vrátil.
const oncePerDay = (list, same, item) => {
  const old = list.find((x) => !x.deleted && same(x))
  return old ? list.map((x) => (x === old ? { ...item, id: old.id } : x)) : [...list, item]
}

export const addWeight = (date, kg) =>
  change((s) => ({ ...s, weights: oncePerDay(s.weights, (w) => w.date === date, { id: newId(), date, kg, updatedAt: stamp() }) }))
export const deleteWeight = (id) => change((s) => ({ ...s, weights: s.weights.map((w) => (w.id === id ? tomb(id) : w)) }))

export const addTest = (test, date, v) => change((s) => ({ ...s, tests: oncePerDay(s.tests, (t) => t.test === test && t.date === date, newTest(test, date, v)) }))
export const deleteTest = (id) => change((s) => ({ ...s, tests: s.tests.map((t) => (t.id === id ? tomb(id) : t)) }))

// Zásilka z hodinek: aktivity, zóny, VO2max, rada na den a na začátku i příprava na závod
export function takeDelivery(d, { plan = false, box } = {}) {
  let result = { added: 0, paired: 0 }
  change((s) => {
    const m = mergeActivities(s.sessions, Array.isArray(d.activities) ? d.activities : [])
    result = { added: m.added, paired: m.paired }
    const next = { ...s, sessions: m.sessions, vo2: mergeVo2(s.vo2, d.vo2) }
    if (d.zones?.z?.length === 5 && JSON.stringify(d.zones) !== JSON.stringify(s.profile.hr)) next.profile = { ...s.profile, hr: { z: d.zones.z.map(Number), max: Number(d.zones.max) || null }, updatedAt: stamp() }
    if (d.advice?.date && d.advice.text) next.advice = { date: String(d.advice.date), title: String(d.advice.title || '').slice(0, 80), text: String(d.advice.text).slice(0, 500), level: ['rest', 'easy', 'ok', 'push'].includes(d.advice.level) ? d.advice.level : null, updatedAt: stamp() }
    if (box) next.settings = { ...s.settings, box, boxAt: Number(d.at) || stamp(), updatedAt: stamp() }
    return plan && d.race ? withPlan(next, racePlan(d.race, s.profile.level)) : next
  })
  return result
}

export function addCustomExercise({ n, m, t }) {
  const ex = { id: 'c_' + newId(), n, m, t, updatedAt: stamp() }
  change((s) => ({ ...s, custom: [...s.custom, ex] }))
  return ex
}

export const importSessions = (sessions, custom = []) =>
  change((s) => ({ ...s, custom: [...s.custom, ...custom], sessions: [...s.sessions, ...sessions] }))

export const saveCoach = (coach) => setState({ coach })
export const setSync = (sync) => setState({ sync })
export const setGarmin = (garmin) => setState({ garmin })

export function resetAll() {
  const theme = getState().settings.theme
  const fresh = defaults()
  setState({ ...fresh, settings: { ...fresh.settings, theme } })
}

export { liveSessions }

// ---- Sloučení dvou zařízení: u každé položky vyhrává novější změna ----

const newer = (a, b) => ((b?.updatedAt || 0) > (a?.updatedAt || 0) ? b : a)

const union = (a = [], b = []) => {
  const m = new Map(a.map((x) => [x.id, x]))
  for (const x of b) m.set(x.id, m.has(x.id) ? newer(m.get(x.id), x) : x)
  return [...m.values()].sort((x, y) => (x.start || 0) - (y.start || 0) || String(x.date || x.id).localeCompare(String(y.date || y.id)))
}

export const syncable = (s) => ({
  v: 1,
  profile: s.profile,
  settings: s.settings,
  plan: s.plan,
  planUpdatedAt: s.planUpdatedAt,
  sessions: s.sessions,
  weights: s.weights,
  vo2: s.vo2,
  tests: s.tests,
  advice: s.advice,
  custom: s.custom,
})

export function mergeData(a, b) {
  const planB = (b.planUpdatedAt || 0) > (a.planUpdatedAt || 0)
  return {
    v: 1,
    profile: newer(a.profile, b.profile),
    settings: newer(a.settings, b.settings),
    plan: planB ? b.plan : a.plan,
    planUpdatedAt: planB ? b.planUpdatedAt : a.planUpdatedAt,
    sessions: union(a.sessions, b.sessions),
    weights: union(a.weights, b.weights),
    vo2: union(a.vo2, b.vo2),
    tests: union(a.tests, b.tests),
    advice: newer(a.advice, b.advice) || null,
    custom: union(a.custom, b.custom),
  }
}

export const applyMerged = (m) => setState((s) => hydrate({ ...s, ...m, onboarded: s.onboarded || m.sessions.length > 0 || !!m.plan }))
