// Výpočty nad skutečnými záznamy. Žádná vymyšlená čísla: co není zapsané, to se neukáže.
import { fallbackExercise, MUSCLES, targetOf } from './exercises.js'
import { addDays, dayKey, diffDays, dow, weekStart } from './dates.js'
import { num, plural } from './format.js'
import { brake, strain } from './load.js'
import { roundKg } from './templates.js'

export const liveSessions = (sessions) => sessions.filter((s) => !s.deleted).sort((a, b) => a.start - b.start)

const exOf = (map, id) => map[id] || fallbackExercise(id)

export const topKg = (sets) => sets.reduce((m, s) => Math.max(m, Number(s.kg) || 0), 0)
const topSets = (sets) => {
  const top = topKg(sets)
  return sets.filter((s) => (Number(s.kg) || 0) === top)
}

// Nejlepší série: u váhy rozhodují kila a pak opakování, u ostatních typů naopak zátěž jen když se používá
const better = (a, b) => {
  if (!b) return true
  const ka = Number(a.kg) || 0
  const kb = Number(b.kg) || 0
  return ka !== kb ? ka > kb : a.n > b.n
}
export const bestSet = (sets) => sets.reduce((best, s) => (better(s, best) ? s : best), null)

export const itemVolume = (ex, sets) =>
  ex.t === 'w' || ex.t === 'b' ? sets.reduce((v, s) => v + (Number(s.kg) || 0) * (Number(s.n) || 0), 0) : 0

export const sessionVolume = (s, map) =>
  (s.items || []).reduce((v, it) => v + itemVolume(exOf(map, it.ex), it.sets), 0)

export const sessionSets = (s) => (s.items || []).reduce((n, it) => n + it.sets.length, 0)

// Historie jednoho cviku, od nejstaršího záznamu
export function exerciseHistory(sessions, exId) {
  const out = []
  for (const s of sessions) {
    if (s.deleted) continue
    const its = (s.items || []).filter((it) => it.ex === exId)
    const sets = its.flatMap((it) => it.sets)
    if (sets.length) out.push({ id: s.id, date: s.date, start: s.start, sets, lo: its[0].lo, hi: its[0].hi, of: its[0].of, rpe: s.rpe, top: topKg(sets), best: bestSet(sets) })
  }
  return out.sort((a, b) => a.start - b.start)
}

export function increment(ex, kg) {
  const lower = ['quads', 'hams', 'glutes', 'calves'].includes(ex.m) || ex.id === 'deadlift'
  if (ex.eq === 'bb') return lower && kg >= 60 ? 5 : 2.5
  if (ex.eq === 'db') return kg < 10 ? 1 : 2
  if (ex.eq === 'kb') return 4
  if (ex.eq === 'mc') return kg >= 40 ? 5 : 2.5
  if (ex.eq === 'cb') return kg >= 60 ? 5 : 2.5
  return ex.t === 'd' ? 5 : 2.5
}

const down = (ex, kg, factor) => {
  const v = roundKg(kg * factor, ex.eq)
  return v < kg ? v : Math.max(0, kg - increment(ex, kg))
}

// Rozsah opakování pro cvik bez plánu: podle toho, co člověk opravdu dává
export function rangeFor(ex, n) {
  if (ex.t === 't') return [n, n + 15]
  if (ex.t === 'd') return [n, n + 10]
  if (ex.t === 'b' && n < 15) return n < 10 ? [n, 12] : [n, 15] // s vlastní vahou napřed přidat opakování
  return [Math.max(1, n - (n >= 15 ? 4 : n >= 10 ? 3 : n >= 6 ? 2 : 1)), n]
}

// Co se u cviku čeká: z plánu, nebo z posledního tréninku
export function targetFor(ex, hist, planItem) {
  if (planItem) return planItem
  const last = hist.at(-1)
  const [sets, lo, hi] = targetOf(ex)
  if (!last) return { ex: ex.id, sets, lo, hi, kg: 0 }
  const n = Math.max(...topSets(last.sets).map((s) => s.n))
  const known = last.lo && last.hi && n <= last.hi + 3 && n >= last.lo - 2
  const [a, b] = known ? [last.lo, last.hi] : rangeFor(ex, n)
  return { ex: ex.id, sets: last.of || last.sets.length, lo: a, hi: b, kg: last.top }
}

/**
 * Doporučení na další trénink jednoho cviku.
 * target: { lo, hi, sets, kg }, hist: exerciseHistory()
 * Vrací { dir, kg, n, text }, dir: new | up | variant | hold | good | down | back
 */
export function suggest(ex, target, hist, { today = dayKey(), map = {} } = {}) {
  const { lo, hi } = target
  const nSets = Number(target.sets) || 3
  const last = hist.at(-1)
  const u = ex.t === 't' ? 's' : ex.t === 'd' ? 'm' : 'opakování'

  if (!last) {
    const kg = Number(target.kg) || 0
    if (ex.t === 'w') return { dir: 'new', kg, n: hi, text: `První trénink s tímhle cvikem. Zvol váhu, se kterou zvládneš ${hi} opakování a dvě by ti ještě zbyla.` }
    return { dir: 'new', kg, n: lo, text: `První trénink s tímhle cvikem. Začni na ${lo} ${u} a sleduj techniku.` }
  }

  const W = last.top
  const work = topSets(last.sets)
  const minN = Math.min(...work.map((s) => s.n))
  // Jedna odcvičená série ještě neznamená, že šly všechny
  const allTop = work.length >= Math.max(Math.min(2, nSets), nSets - 1) && minN >= hi
  const gap = diffDays(last.date, today)

  if (gap >= 21 && W > 0) {
    const kg = down(ex, W, gap >= 42 ? 0.8 : 0.9)
    return { dir: 'back', kg, n: lo, text: `Naposledy před ${gap} dny. Začni na ${num(kg)} kg a vrať se postupně na ${num(W)} kg.` }
  }

  // Nová fáze přípravy chce jiný počet opakování: váha se přepočítá podle toho, co minule šlo
  if (ex.t === 'w' && W > 0 && last.lo && Math.abs(last.hi - hi) >= 2) {
    const e1 = Math.max(...work.map((s) => W * (1 + s.n / 30)))
    const kg = roundKg(e1 / (1 + hi / 30), ex.eq)
    if (kg !== W) return { dir: kg > W ? 'up' : 'down', kg, n: lo, text: `Teď je na řadě ${lo === hi ? lo : `${lo} až ${hi}`} ${u}. Podle minula začni na ${num(kg)} kg.` }
  }

  if (ex.t === 'w' || (ex.load && W > 0)) {
    const kgUp = W + increment(ex, W)
    if (allTop && last.rpe >= 4 && hist.at(-2)?.top !== W) return { dir: 'hold', kg: W, n: hi, text: `Minule ${num(W)} kg na ${hi} šlo, ale ztěžka. Dnes to zopakuj, pak přidáme.` }
    if (allTop) return { dir: 'up', kg: kgUp, n: lo, text: `Minule ${num(W)} kg ${work.length > 1 ? `a všechny série na ${hi}` : `na ${minN}${ex.t === 'd' ? ' m' : ''}`}. Dnes nalož ${num(kgUp)} kg.` }
    if (last.rpe === 1 && minN >= lo) return { dir: 'up', kg: kgUp, n: lo, text: `Minule to s ${num(W)} kg bylo lehké. Dnes nalož ${num(kgUp)} kg.` }

    const last3 = hist.slice(-3)
    const stuck = last3.length === 3 && last3.every((h) => h.top === W && Math.min(...topSets(h.sets).map((s) => s.n)) >= lo)
    if (stuck) return { dir: 'up', kg: kgUp, n: lo, text: `Třikrát po sobě ${num(W)} kg, stojíš na místě. Zkus ${num(kgUp)} kg, i kdyby to bylo o pár opakování míň.` }

    const last2 = hist.slice(-2)
    const avg = (h) => {
      const t = topSets(h.sets)
      return t.reduce((a, s) => a + s.n, 0) / t.length
    }
    if (last2.length === 2 && last2.every((h) => avg(h) < lo) && last2[0].top <= W) {
      const kg = down(ex, W, 0.9)
      return { dir: 'down', kg, n: lo, text: `Dvakrát po sobě pod ${lo} ${u}. Uber na ${num(kg)} kg a vystoupej zpátky.` }
    }

    const prev = hist.at(-2)
    const n = Math.min(hi, Math.max(lo, minN + (ex.t === 'd' ? 5 : 1)))
    if (prev && W > prev.top) return { dir: 'good', kg: W, n, text: `Posun z ${num(prev.top)} na ${num(W)} kg. Drž váhu a přidávej opakování, cíl je ${hi}.` }
    if (n >= hi) return { dir: 'hold', kg: W, n, text: `Zůstaň na ${num(W)} kg. Až dáš všechny série na ${hi}${ex.t === 'd' ? ' m' : ''}, přidáme váhu.` }
    return { dir: 'hold', kg: W, n, text: `Zůstaň na ${num(W)} kg a zkus v každé sérii ${n}${ex.t === 'd' ? ' m' : ''}. Na ${hi} přidáme váhu.` }
  }

  // Vlastní váha, čas, vzdálenost
  if (allTop) {
    if (ex.add) {
      const kg = W + 2.5
      return { dir: 'up', kg, n: lo, text: `Všechny série na ${hi}. Přidej závaží ${num(kg)} kg.` }
    }
    const next = ex.next && map[ex.next]
    if (next) return { dir: 'variant', kg: W, n: hi, next: next.id, text: `Všechny série na ${hi} ${ex.t === 'b' ? '' : u + ' '}máš. Zkus těžší variantu: ${next.n}.`.replace('  ', ' ') }
    const n = ex.t === 't' ? minN + 10 : ex.t === 'd' ? minN + 10 : minN + 2
    return { dir: 'up', kg: W, n, text: `Horní hranici už dáváš. Zkus ${n} ${u}.` }
  }
  const n = Math.min(hi, Math.max(lo, minN + (ex.t === 'b' ? 1 : 5)))
  return { dir: 'hold', kg: W, n, text: `Minule ${minN} ${u} v nejslabší sérii. Dnes zkus ${n}${ex.t === 'b' ? '' : ` ${u}`}.` }
}

// Doporučení na dnešek i s únavou z hodinek: přetížení váhu sníží, rychle rostoucí zátěž zastaví přidávání
export function advise(ex, target, hist, { strain: st, ...opts } = {}) {
  const r = suggest(ex, target, hist, opts)
  const b = brake(ex, st)
  const last = hist.at(-1)
  if (!b || !last || ['new', 'back', 'down'].includes(r.dir)) return r
  const W = last.top
  const n = Math.min(...topSets(last.sets).map((s) => s.n))
  if (b.hard && ex.t === 'w' && W > 0) {
    const kg = down(ex, W, 0.9)
    return { dir: 'ease', kg, n, text: `Minule ${num(W)} kg, dnes uber na ${num(kg)} kg: ${b.why}.` }
  }
  if (b.hard) {
    const less = Math.max(1, Math.round(n * 0.8))
    return { dir: 'ease', kg: W, n: less, text: `Dnes stačí ${less}${ex.t === 't' ? ' s' : ex.t === 'd' ? ' m' : '×'}: ${b.why}.` }
  }
  if (r.dir !== 'up' && r.dir !== 'variant') return r
  return { dir: 'hold', kg: W, n, text: r.kg > W ? `Na ${num(r.kg)} kg už máš, ale ${b.why}. Dnes zůstaň na ${num(W)} kg.` : `Přidáme příště, protože ${b.why}. Dnes zůstaň na ${n}${ex.t === 't' ? ' s' : ex.t === 'd' ? ' m' : '×'}.` }
}

// Stejná rada mimo trénink, třeba v souhrnu hned po něm
export const forNext = (text) => text.replace(/\bMinule\b/g, 'Naposledy').replace(/\bDnes\b/g, 'Příště')

// Cviky z posledních týdnů s radou, kolik dát dnes. Napřed ty, které čekají nejdéle, dnešní až na konec.
export function nextUp(state, map, today = dayKey()) {
  const sessions = liveSessions(state.sessions).filter((s) => s.items?.length)
  const planned = new Map((state.plan?.days || []).flatMap((d) => d.items || []).map((it) => [it.ex, it]))
  const st = strain(state, today)
  const seen = new Map()
  for (const s of sessions) s.items.forEach((it, k) => seen.set(it.ex, { days: diffDays(s.date, today), k }))
  const group = (x) => (x.days <= 0 ? 2 : x.days <= 14 ? 0 : 1)
  return [...seen]
    .filter(([, x]) => x.days <= 60)
    .sort(([, a], [, b]) => group(a) - group(b) || (group(a) === 1 ? a.days - b.days : b.days - a.days) || a.k - b.k)
    .map(([id, x]) => {
      const ex = exOf(map, id)
      const hist = exerciseHistory(sessions, id)
      const t = targetFor(ex, hist, planned.get(id))
      // Po dnešním tréninku už jde o příště, únava se do té doby změní
      return { ex, days: x.days, last: hist.at(-1), r: x.days <= 0 ? suggest(ex, t, hist, { today, map }) : advise(ex, t, hist, { today, map, strain: st }) }
    })
}

// Osobní rekordy všech cviků, které uživatel aspoň jednou odcvičil
export function personalRecords(sessions, map) {
  const ids = new Set()
  for (const s of sessions) if (!s.deleted) for (const it of s.items || []) if (it.sets.length) ids.add(it.ex)
  const out = []
  for (const id of ids) {
    const ex = exOf(map, id)
    const hist = exerciseHistory(sessions, id)
    let best = null
    let date = null
    for (const h of hist) if (better(h.best, best)) { best = h.best; date = h.date }
    const first = hist[0].best
    const byKg = ex.t === 'w' || topKg([best]) > 0
    const a = byKg ? Number(first.kg) || 0 : first.n
    const b = byKg ? Number(best.kg) || 0 : best.n
    out.push({ ex, best, date, first, firstDate: hist[0].date, count: hist.length, byKg, gain: b - a, pct: a > 0 ? Math.round(((b - a) / a) * 100) : null, last: hist.at(-1).date })
  }
  return out.sort((x, y) => y.count - x.count || y.gain - x.gain)
}

// Série, které v daném tréninku překonaly dosavadní maximum
export function newRecords(session, sessions, map) {
  const before = sessions.filter((s) => !s.deleted && s.id !== session.id && s.start < session.start)
  const out = []
  for (const id of new Set((session.items || []).map((it) => it.ex))) {
    const hist = exerciseHistory(before, id)
    if (!hist.length) continue
    const prev = hist.reduce((b, h) => (better(h.best, b) ? h.best : b), null)
    const now = bestSet(session.items.filter((it) => it.ex === id).flatMap((it) => it.sets))
    if (now && better(now, prev)) out.push({ ex: exOf(map, id), prev, now })
  }
  return out
}

// Průměrný nárůst váhy v kg za měsíc
export function gainStats(sessions, map, today = dayKey()) {
  const rows = []
  const recent = []
  let heaviest = null
  for (const r of personalRecords(sessions, map)) {
    if (r.ex.t !== 'w') continue
    const kg = Number(r.best.kg) || 0
    if (!heaviest || kg > heaviest.kg) heaviest = { ex: r.ex, kg, date: r.date }
    const hist = exerciseHistory(sessions, r.ex.id)
    const span = diffDays(hist[0].date, hist.at(-1).date)
    if (hist.length >= 2 && span >= 14) rows.push({ ex: r.ex, from: hist[0].top, to: kg, gain: kg - hist[0].top, date: r.date, days: span, perMonth: (hist.at(-1).top - hist[0].top) / (span / 30.4) })
    const month = hist.filter((h) => diffDays(h.date, today) <= 31)
    if (month.length >= 2 && diffDays(month[0].date, month.at(-1).date) >= 7) recent.push(month.at(-1).top - month[0].top)
  }
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)
  return {
    perMonth: mean(rows.map((r) => r.perMonth)),
    lastMonth: mean(recent),
    top: rows.filter((r) => r.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 2),
    heaviest,
  }
}

export function weekSummary(sessions, map, anyDay = dayKey()) {
  const start = weekStart(anyDay)
  const days = Array.from({ length: 7 }, (_, i) => ({ date: addDays(start, i), sessions: [], sec: 0, volume: 0, sets: 0, km: 0 }))
  for (const s of sessions) {
    if (s.deleted) continue
    const i = diffDays(start, s.date)
    if (i < 0 || i > 6) continue
    const d = days[i]
    d.sessions.push(s)
    d.sec += s.dur || 0
    d.volume += sessionVolume(s, map)
    d.sets += sessionSets(s)
    d.km += s.cardio?.km || 0
  }
  const sum = (k) => days.reduce((a, d) => a + d[k], 0)
  return { start, days, count: days.reduce((a, d) => a + d.sessions.length, 0), sec: sum('sec'), volume: sum('volume'), sets: sum('sets'), km: sum('km') }
}

export function dayMinutes(day, restDefault = 90) {
  if (day.kind === 'cardio') return day.cardio?.min || 0
  if (day.kind !== 'strength') return 0
  const sec = (day.items || []).reduce((t, it, i, all) => {
    const inSuperset = it.ss && all[i + 1]?.ss === it.ss
    return t + it.sets * (45 + (inSuperset ? 10 : it.rest ?? restDefault))
  }, 300)
  return Math.round(sec / 60 / 5) * 5
}

const planVolume = (plan, map) =>
  plan.days.reduce((v, d) => v + (d.items || []).reduce((a, it) => a + (exOf(map, it.ex).t === 'w' ? it.sets * ((it.lo + it.hi) / 2) * (Number(it.kg) || 0) : 0), 0), 0)

// Týdenní cíle: co si uživatel nastaví ručně, má přednost před odhadem z plánu
export function weeklyGoals(state, map, today = dayKey()) {
  const g = state.settings.goals || {}
  const plan = state.plan
  // Prázdný vlastní plán nemá žádný tréninkový den, platí pro něj stejný základ jako bez plánu
  const workouts = g.workouts || plan?.days.filter((d) => d.kind !== 'rest').length || 3
  const minutes = g.minutes || plan?.days.reduce((a, d) => a + dayMinutes(d, state.settings.rest), 0) || 180
  let volume = g.volume || 0
  if (!volume) {
    // Objem podle posledních čtyř odcvičených týdnů + 5 %, bez historie podle plánu
    const past = [1, 2, 3, 4].map((w) => weekSummary(state.sessions, map, addDays(today, -7 * w)).volume).filter((v) => v > 0)
    const base = past.length ? (past.reduce((a, b) => a + b, 0) / past.length) * 1.05 : plan ? planVolume(plan, map) : 0
    volume = Math.round(base / 500) * 500
  }
  return { workouts, minutes: Math.round(minutes / 5) * 5, volume }
}

// Kolik týdnů v řadě byl splněný počet tréninků. Rozběhnutý týden sérii nepřeruší.
export function weekStreak(sessions, goal, today = dayKey()) {
  if (!(goal > 0)) return 0 // s nulovým cílem by počítání nikdy neskončilo
  const perWeek = {}
  for (const s of sessions) if (!s.deleted) perWeek[weekStart(s.date)] = (perWeek[weekStart(s.date)] || 0) + 1
  let w = weekStart(today)
  let n = (perWeek[w] || 0) >= goal ? 1 : 0
  for (w = addDays(w, -7); (perWeek[w] || 0) >= goal; w = addDays(w, -7)) n++
  return n
}

// Rady na domovskou obrazovku, seřazené podle důležitosti
export function coachTips(state, map, today = dayKey()) {
  const sessions = liveSessions(state.sessions)
  const tips = []
  const seen = new Set()
  const st = strain(state, today)
  if (st.level === 'high' || st.level === 'raised') tips.push({ kind: 'rest', title: st.level === 'high' ? 'Dnes uber' : 'Dnes nepřidávej', text: `${st.why[0].toUpperCase()}${st.why.slice(1)}. ${st.level === 'high' ? 'Lehčí trénink teď udělá víc než další těžký.' : 'Drž váhy z minula.'}`, rank: -1 })

  if (state.plan) {
    const start = dow(today)
    const trained = sessions.some((x) => x.date === today && x.kind === 'strength')
    for (let i = 0; i < 7; i++) {
      const day = state.plan.days[(start + i) % 7]
      for (const it of day.items || []) {
        if (seen.has(it.ex)) continue
        seen.add(it.ex)
        const ex = exOf(map, it.ex)
        const hist = exerciseHistory(sessions, it.ex)
        if (!hist.length) continue
        const s = i === 0 ? advise(ex, it, hist, { today, map, strain: st }) : suggest(ex, it, hist, { today, map })
        const rank = { down: 0, up: 1, variant: 2, back: 3, good: 4 }[s.dir]
        if (rank !== undefined) tips.push({ kind: s.dir, title: ex.n, text: i === 0 && !trained ? s.text : forNext(s.text), rank: rank + i / 10 })
      }
    }
  }

  // Tři a víc dní zátěže po sobě
  let run = 0
  const daysWith = new Set(sessions.filter((s) => s.kind === 'strength' || (s.cardio && s.cardio.type !== 'stretch' && s.cardio.type !== 'walk')).map((s) => s.date))
  for (let d = daysWith.has(today) ? today : addDays(today, -1); daysWith.has(d); d = addDays(d, -1)) run++
  if (run >= 3) tips.push({ kind: 'rest', title: 'Čas na volnější den', text: `${run} ${plural(run, 'den', 'dny', 'dní')} zátěže po sobě. Dej si chůzi nebo strečink, síla roste při odpočinku.`, rank: 0.5 })

  // Partie, která dlouho chybí. Tréninky z hodinek cviky nemají, ty o partiích nic neříkají.
  const strength = sessions.filter((s) => s.kind === 'strength' && s.items?.length)
  const planned = new Set((state.plan?.days || []).flatMap((d) => d.items || []).map((it) => exOf(map, it.ex).m))
  if (strength.length >= 6 && diffDays(strength[0].date, today) >= 21) {
    const lastBy = {}
    for (const s of strength) for (const it of s.items) lastBy[exOf(map, it.ex).m] = s.date
    const groups = [['legs', 'Nohy', ['quads', 'hams', 'glutes']], ['back', MUSCLES.back, ['back']], ['chest', MUSCLES.chest, ['chest']]]
    for (const [, label, ms] of groups) {
      const last = ms.map((m) => lastBy[m]).filter(Boolean).sort().at(-1)
      const gap = last ? diffDays(last, today) : null
      const inPlan = ms.some((m) => planned.has(m))
      if (gap === null ? !inPlan : gap >= 14) tips.push({ kind: 'muscle', title: label, text: gap === null ? 'V záznamech zatím nejsou ani jednou. Přidej je do plánu.' : `Naposledy před ${gap} dny. ${inPlan ? 'V plánu jsou, tak je nevynechávej.' : 'Zařaď je do dalšího tréninku.'}`, rank: 3.5 })
    }
  }

  return tips.sort((a, b) => a.rank - b.rank)
}
