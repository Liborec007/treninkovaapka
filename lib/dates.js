// Práce s daty v místním čase. Den je vždy klíč "RRRR-MM-DD", týden začíná pondělím.
export const DAYS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']
export const DAYS_LONG = ['pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota', 'neděle']
const MONTHS_GEN = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července', 'srpna', 'září', 'října', 'listopadu', 'prosince']
const MONTHS = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen', 'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec']

const pad = (n) => String(n).padStart(2, '0')

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const parseKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export const dow = (key) => (parseKey(key).getDay() + 6) % 7

export const addDays = (key, n) => {
  const d = parseKey(key)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

export const weekStart = (key) => addDays(key, -dow(key))
export const diffDays = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5)

export const fmtDate = (key) => {
  const d = parseKey(key)
  return `${d.getDate()}.\u00a0${d.getMonth() + 1}.`
}
export const fmtDateYear = (key) => `${fmtDate(key)}\u00a0${parseKey(key).getFullYear()}`
export const fmtDateLong = (key) => {
  const d = parseKey(key)
  return `${DAYS_LONG[dow(key)]} ${d.getDate()}.\u00a0${MONTHS_GEN[d.getMonth()]}`
}
export const fmtMonth = (key) => {
  const d = parseKey(key)
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

export const relativeDay = (key, today = dayKey()) => {
  const diff = diffDays(key, today)
  if (diff === 0) return 'dnes'
  if (diff === 1) return 'včera'
  if (diff > 1 && diff < 7) return `před ${diff} dny`
  return fmtDate(key)
}

// ISO číslo týdne (pro export)
export const isoWeek = (key) => {
  const d = parseKey(addDays(weekStart(key), 3))
  const jan4 = weekStart(`${d.getFullYear()}-01-04`)
  return { year: d.getFullYear(), week: 1 + Math.round(diffDays(jan4, weekStart(key)) / 7) }
}

export const clock = (sec) => {
  const s = Math.max(0, Math.round(sec))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

// Odpočet pauzy: 2:30
export const countdown = (sec) => `${Math.floor(sec / 60)}:${pad(sec % 60)}`

export const fmtMinutes = (min) => {
  const m = Math.round(min)
  if (m < 60) return `${m} min`
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`
}
