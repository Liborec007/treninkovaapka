// Zátěž z tréninků a hodinek. Pozná týden, na který tělo není zvyklé, a den po dlouhém běhu nebo túře.
import { addDays, dayKey, diffDays } from './dates.js'
import { num } from './format.js'

// Body za minutu bez tepu: podle druhu pohybu
const BASE = { run: 3, treadmill: 3, hiit: 4, bike: 2, swim: 3, walk: 1, stretch: 0.5, other: 2 }
const FEEL = [2, 1.5, 2, 2.5, 3, 3.5] // silový trénink podle toho, jaký byl (0 = nehodnocený)

// Zóna 1 až 5 podle hranic z hodinek, bez nich podle podílu z maximálního tepu
const zoneOf = (hr, zones) => {
  if (zones?.z?.length === 5) return Math.max(1, zones.z.filter((floor) => hr >= floor).length)
  const pct = hr / (zones?.max || 185)
  return pct >= 0.9 ? 5 : pct >= 0.8 ? 4 : pct >= 0.7 ? 3 : pct >= 0.6 ? 2 : 1
}

export function sessionLoad(s, zones) {
  const min = s.cardio?.min || (s.dur || 0) / 60
  const hr = s.hr || s.cardio?.hr
  if (s.kind === 'strength') return min * Math.max(FEEL[s.rpe || 0] || 2, hr ? zoneOf(hr, zones) : 0) // tep sílu podceňuje
  return min * (hr ? zoneOf(hr, zones) : BASE[s.cardio?.type] ?? 2)
}

const LEG_SPORT = ['run', 'treadmill', 'walk', 'bike', 'hiit']

/**
 * Posledních 7 dní proti průměrnému týdnu za poslední 4 týdny.
 * level: high (uber), raised (nepřidávej), ok, none (málo dat)
 * legs: včerejší nebo dnešní dlouhý běh, túra nebo kolo, po kterých nohy potřebují víc času
 */
export function strain(state, today = dayKey()) {
  const zones = state.profile?.hr
  const live = state.sessions.filter((s) => !s.deleted && s.date <= today)
  const month = live.filter((s) => diffDays(s.date, today) < 28)
  const sum = (list) => list.reduce((a, s) => a + sessionLoad(s, zones), 0)
  const usual = sum(month) / 4
  const week = sum(month.filter((s) => diffDays(s.date, today) < 7))

  const heavy = month
    .filter((s) => s.kind === 'cardio' && LEG_SPORT.includes(s.cardio?.type) && diffDays(s.date, today) <= 1)
    .map((s) => ({ s, load: sessionLoad(s, zones), min: s.cardio.min }))
    .filter((x) => x.min >= 90 || x.load >= 200)
    .sort((a, b) => b.load - a.load)[0]
  const legs = heavy ? { name: heavy.s.name, when: heavy.s.date === today ? 'dnes' : 'včera', min: Math.round(heavy.min) } : null

  // Rada z hodinek na dnešek (připravenost, HRV) má přednost před naším počítáním
  const told = state.advice?.date === today ? state.advice.level : null
  if (told === 'rest' || told === 'easy') {
    return { level: told === 'rest' ? 'high' : 'raised', legs, pct: null, why: 'hodinky dnes hlásí únavu' }
  }
  const first = live.reduce((d, s) => (s.date < d ? s.date : d), today)
  if (month.length < 6 || diffDays(first, today) < 21 || usual < 60) return { level: 'none', legs, pct: null, why: '' }
  const pct = Math.round((week / usual - 1) * 100)
  // Pár tréninků po pauze není přetížení, i když je to dvojnásobek minulých týdnů
  const level = week < 400 ? 'ok' : pct > 50 ? 'high' : pct > 30 ? 'raised' : 'ok'
  return { level, legs, pct, why: level === 'ok' ? '' : `za posledních 7 dní máš o ${num(pct)} % větší zátěž než obvykle` }
}

const LEGS = ['quads', 'hams', 'glutes', 'calves']

// Důvod, proč dnes u cviku nepřidávat, nebo null
export function brake(ex, st) {
  if (!st) return null
  if (st.level === 'high' || st.level === 'raised') return { hard: st.level === 'high', why: st.why }
  if (st.legs && LEGS.includes(ex.m)) return { hard: false, why: `${st.legs.when} dostaly nohy zabrat (${st.legs.name}, ${num(st.legs.min)} min)` }
  return null
}
