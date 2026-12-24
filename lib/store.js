'use client'
// Stav appky. Všechno leží v telefonu (localStorage), takže appka jede i bez signálu.
import { useSyncExternalStore } from 'react'
import { exerciseMap } from './exercises.js'
import { dayKey } from './dates.js'
import { exerciseHistory, liveSessions, suggest } from './engine.js'
import { newId } from './templates.js'

export const KEY = 'treninkovaapka:v1'

export const defaults = () => ({
  v: 1,
  onboarded: false,
  profile: { name: '', level: 'beginner', goal: 'muscle', env: 'g', updatedAt: 0 },
  settings: { theme: 'auto', rest: 90, sound: true, vibrate: true, awake: true, alarm: true, goals: {}, updatedAt: 0 },
  plan: null,
  planUpdatedAt: 0,
  sessions: [],
  weights: [],
  custom: [],
  active: null, // rozdělaný trénink, jen v tomhle zařízení
  sync: null, // { code, at, etag, error }
  coach: null, // poslední rozbor od AI
  dismissed: {},
})

let state = null
let saveFailed = false
const server = defaults()
const subs = new Set()

const hydrate = (raw) => {
  const base = defaults()
  const s = raw && typeof raw === 'object' ? raw : {}
  return {
    ...base,
    ...s,
    profile: { ...base.profile, ...s.profile },
    settings: { ...base.settings, ...s.settings, goals: { ...(s.settings?.goals || {}) } },
    sessions: Array.isArray(s.sessions) ? s.sessions : [],
    weights: Array.isArray(s.weights) ? s.weights : [],
    custom: Array.isArray(s.custom) ? s.custom : [],
    dismissed: s.dismissed || {},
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
export const setPlan = (plan) => change((s) => ({ ...s, plan, planUpdatedAt: stamp() }))
export const updatePlanDay = (i, day) =>
  change((s) => ({ ...s, plan: { ...s.plan, days: s.plan.days.map((d, j) => (j === i ? day : d)) }, planUpdatedAt: stamp() }))
export const finishOnboarding = () => setState({ onboarded: true })
export const dismiss = (key) => setState((s) => ({ ...s, dismissed: { ...s.dismissed, [key]: stamp() } }))

// ---- Trénink ----

export function buildItem(planItem, s = getState()) {
  const map = exerciseMap(s.custom)
  const ex = map[planItem.ex] || { id: planItem.ex, t: 'w', eq: 'ot', m: 'full' }
  const hist = exerciseHistory(s.sessions, planItem.ex)
  const hint = suggest(ex, planItem, hist, { map })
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

export function startWorkout(day, dayIdx = null) {
  const s = getState()
  setState({
    active: {
      id: newId(),
      name: day?.name || 'Volný trénink',
      env: day?.env || s.profile.env,
      dayIdx,
      start: Date.now(),
      items: (day?.items || []).map((it) => buildItem(it, s)),
      focus: 0,
      restEnd: null,
      restTotal: 0,
    },
  })
}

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
  const items = a.items
    .map((it) => ({ ex: it.ex, lo: it.lo, hi: it.hi, sets: it.sets.filter((x) => x.done).map((x) => ({ kg: Number(x.kg) || 0, n: Number(x.n) || 0 })) }))
    .filter((it) => it.sets.length)
  if (!items.length) return null
  // Když se zapomene ukončit, počítá se čas do poslední odškrtnuté série
  const lastDone = Math.max(...a.items.flatMap((it) => it.sets.map((x) => x.doneAt || 0)))
  const now = Date.now()
  const end = lastDone && now - lastDone > 20 * 60e3 ? lastDone + 60e3 : now
  const session = {
    id: a.id, kind: 'strength', name: a.name, env: a.env, dayIdx: a.dayIdx,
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

export const addCardio = ({ date, type, min, km, hr, elev, note, name }) => {
  const id = newId()
  const start = date === dayKey() ? Date.now() - min * 60e3 : new Date(`${date}T12:00:00`).getTime()
  change((s) => ({
    ...s,
    sessions: [...s.sessions, { id, kind: 'cardio', name, date, start, dur: Math.round(min * 60), cardio: { type, min, km, hr, elev }, note: note || '', rpe: null, updatedAt: stamp() }],
  }))
  return id
}

export const addWeight = (date, kg) =>
  change((s) => ({ ...s, weights: [...s.weights.filter((w) => w.date !== date || w.deleted), { id: newId(), date, kg, updatedAt: stamp() }] }))
export const deleteWeight = (id) => change((s) => ({ ...s, weights: s.weights.map((w) => (w.id === id ? tomb(id) : w)) }))

export function addCustomExercise({ n, m, t }) {
  const ex = { id: 'c_' + newId(), n, m, t, updatedAt: stamp() }
  change((s) => ({ ...s, custom: [...s.custom, ex] }))
  return ex
}

export const importSessions = (sessions, custom = []) =>
  change((s) => ({ ...s, custom: [...s.custom, ...custom], sessions: [...s.sessions, ...sessions] }))

export const saveCoach = (coach) => setState({ coach })
export const setSync = (sync) => setState({ sync })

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
    custom: union(a.custom, b.custom),
  }
}

export const applyMerged = (m) => setState((s) => hydrate({ ...s, ...m, onboarded: s.onboarded || m.sessions.length > 0 || !!m.plan }))
