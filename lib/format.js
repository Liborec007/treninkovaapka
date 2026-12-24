const nf = (max) => new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: max })
const n0 = nf(0)
const n1 = nf(1)
const n2 = nf(2)

export const num = (v, digits = 2) => (digits === 0 ? n0 : digits === 1 ? n1 : n2).format(v)

// Objem: do 10 tun celé kilogramy, pak tuny s jedním desetinným místem
export const tons = (kg) => (kg >= 10000 ? `${n1.format(kg / 1000)} t` : `${n0.format(kg)} kg`)

export const plural = (n, one, few, many) => {
  const a = Math.abs(n)
  if (!Number.isInteger(a)) return few
  return a === 1 ? one : a >= 2 && a <= 4 ? few : many
}
export const count = (n, one, few, many) => `${num(n)} ${plural(n, one, few, many)}`

// "62,5" i "62.5" → 62.5, nesmysly → null
export const parseNum = (s) => {
  if (typeof s === 'number') return Number.isFinite(s) ? s : null
  const v = Number(String(s ?? '').replace(/\s/g, '').replace(',', '.'))
  return String(s ?? '').trim() !== '' && Number.isFinite(v) ? v : null
}

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

const pad = (n) => String(n).padStart(2, '0')
export const pace = (min, km) => {
  if (!min || !km) return null
  const s = Math.round((min * 60) / km)
  return `${Math.floor(s / 60)}:${pad(s % 60)} /km`
}

// Zápis jedné série podle typu cviku
export const setText = (ex, s) => {
  const kg = Number(s.kg) || 0
  if (ex.t === 't') return `${num(s.n)} s`
  if (ex.t === 'd') return kg ? `${num(kg)} kg × ${num(s.n)} m` : `${num(s.n)} m`
  if (ex.t === 'b') return kg ? `${num(s.n)}× + ${num(kg)} kg` : `${num(s.n)}×`
  return kg ? `${num(kg)} kg × ${num(s.n)}` : `${num(s.n)}×`
}

export const unitOf = (ex) => (ex.t === 't' ? 's' : ex.t === 'd' ? 'm' : 'opak.')

export const targetText = (ex, it) => {
  const range = it.lo === it.hi ? `${it.lo}` : `${it.lo}–${it.hi}`
  const unit = ex.t === 't' ? ' s' : ex.t === 'd' ? ' m' : ''
  return `${it.sets.length ?? it.sets} × ${range}${unit}${ex.side ? ' na stranu' : ''}`
}

// Číslo se na konci řádku neoddělí od slova, ke kterému patří
export const tie = (text) =>
  String(text || '')
    .replace(/(\d) (?=(?:kg|s|m|min|%|dní|opakování)(?![a-zá-ž]))/g, '$1\u00a0')
    .replace(/(^|[ (])(na|zkus|nalož|z|o|a) (?=\d)/g, '$1$2\u00a0')
