'use client'
import { exerciseHistory, liveSessions, sessionVolume, weekSummary } from './engine.js'
import { fallbackExercise, MUSCLES, EX } from './exercises.js'
import { addDays, dayKey, fmtDate } from './dates.js'
import { setText, targetText } from './format.js'
import { buildPlanOffline, newId, startKg } from './templates.js'
import { SITE } from './native.js'
import { planAt } from './race.js'

async function call(body) {
  try {
    const res = await fetch(`${SITE}/api/coach`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    return res.ok ? data : { error: data.error || 'unavailable' }
  } catch {
    return { error: 'offline' }
  }
}

// Plán od AI. Když není dostupná, složí se z hotových šablon, ať uživatel neodejde s prázdnou.
export async function requestPlan(form) {
  const res = await call({ kind: 'plan', form })
  if (!res.plan) return { plan: buildPlanOffline(form), source: 'offline', reason: res.error }
  const days = res.plan.days.map((d) => (d.items ? { ...d, items: d.items.map((it) => ({ ...it, kg: startKg(EX[it.ex], form.level) })) } : d))
  return { plan: { id: newId(), name: res.plan.name, source: 'ai', why: res.plan.why, days }, source: 'ai' }
}

// Do rozboru jdou jen čísla z tréninků, žádné jméno ani poznámky
export function reviewData(state, map) {
  const sessions = liveSessions(state.sessions)
  const today = dayKey()
  const weeks = [5, 4, 3, 2, 1, 0].map((w) => {
    const s = weekSummary(sessions, map, addDays(today, -7 * w))
    return { week: fmtDate(s.start), workouts: s.count, minutes: Math.round(s.sec / 60), volumeKg: Math.round(s.volume), km: Math.round(s.km * 10) / 10 }
  })
  const targets = {}
  for (const d of planAt(state.plan, today)?.days || []) for (const it of d.items || []) targets[it.ex] = it
  const since = addDays(today, -56)
  const ids = [...new Set(sessions.filter((s) => s.date >= since).flatMap((s) => (s.items || []).map((it) => it.ex)))]
  const exercises = ids.slice(-25).map((id) => {
    const ex = map[id] || fallbackExercise(id)
    return {
      name: ex.n.slice(0, 60),
      muscle: MUSCLES[ex.m] || '',
      target: targets[id] ? targetText(ex, targets[id]) : '',
      log: exerciseHistory(sessions, id).slice(-6).map((h) => `${fmtDate(h.date)}: ${h.sets.map((x) => setText(ex, x)).join(', ')}`.slice(0, 80)),
    }
  })
  const last = sessions.filter((s) => s.kind === 'strength').at(-1)
  return {
    goal: state.profile.goal,
    level: state.profile.level,
    weeks,
    exercises,
    lastWorkout: last ? `${last.name}, ${fmtDate(last.date)}, ${Math.round(last.dur / 60)} min, objem ${Math.round(sessionVolume(last, map))} kg` : '',
  }
}

export async function requestReview(state, map) {
  const res = await call({ kind: 'review', data: reviewData(state, map) })
  return res.review ? { review: { ...res.review, at: Date.now() } } : { error: res.error }
}

// Zmenší fotku v telefonu, ať se rychle odešle i na slabém signálu
async function shrink(file) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * k))
    c.height = Math.max(1, Math.round(img.naturalHeight * k))
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.8).split(',')[1]
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function identifyPhoto(file, env) {
  let image
  try {
    image = await shrink(file)
  } catch {
    return { error: 'image' }
  }
  const res = await call({ kind: 'photo', image, env })
  return res.photo ? { photo: res.photo } : { error: res.error }
}

export const COACH_ERRORS = {
  offline: 'AI kouč potřebuje internet. Rady v appce fungují i bez něj.',
  limit: 'Pro tuhle hodinu už je rozborů dost. Zkus to později.',
  unavailable: 'AI kouč teď neodpovídá. Rady v appce fungují i bez něj.',
  invalid: 'AI kouč teď neodpovídá. Rady v appce fungují i bez něj.',
  image: 'Tuhle fotku nejde otevřít. Zkus ji vyfotit znovu.',
  input: 'Tohle se nepovedlo odeslat. Zkontroluj zadání.',
}
