// Rychlý zápis: „benč 60x8“, „dřep 3x8 80 kg“, „shyby 8 8 7“, „plank 45 s“
// Bez (?<!…) v regulárních výrazech: starší iPhony je neznají a appka by se vůbec nespustila
const val = (t) => Number(t.replace(',', '.'))

const tidy = (text) =>
  ` ${String(text || '').toLowerCase()} `
    .replace(/[×✕✖*]/g, 'x')
    .replace(/(\d)\s*(?:krát|krat)(?=\s*\d)/g, '$1x')
    .replace(/(\d)\s*(?:kilogram\p{L}*|kil[oa]?|kg)(?!\p{L})/gu, '$1kg ')
    .replace(/(\d)\s*(?:opakován\p{L}*|opakovan\p{L}*|opak|op|krát|krat|reps?)(?!\p{L})\.?/gu, '$1r ')
    .replace(/(\d)\s*(?:sekund\p{L}*|vteřin\p{L}*|sec|s)(?!\p{L})/gu, '$1s ')
    .replace(/(\d)\s*(?:metr\p{L}*|m)(?!\p{L})/gu, '$1m ')
    .replace(/(\d)\s*(?:séri\p{L}*|seri\p{L}*|sér|ser)(?!\p{L})\.?/gu, '$1y ')
    .replace(/((?:kg|r|s|m)?)\s*x\s*(?=\d)/g, '$1x')
    .replace(/(^|[^\d.,])(\d{1,2}(?:\s*[,;/]\s*\d{1,2}){2,})(?![\d.,])/g, (_, before, l) => before + l.replace(/[,;/]/g, ' ')) // 8,8,7

// Rozdělí text na název cviku a čísla
export function splitEntry(text) {
  const t = tidy(text)
  const at = t.search(/\d/)
  if (at < 0) return { q: t.trim(), tail: '' }
  const head = t.slice(0, at).replace(/[\s:,–-]+$/, '').replace(/\s(?:s|se|na|po|za|x)$/, '').trim()
  if (head) return { q: head, tail: t.slice(at).trim() }
  // Čísla napřed: „60x8 benč“
  const word = [...t.matchAll(/[\p{L}\d]+/gu)].find((m) => /^\p{L}{3,}/u.test(m[0]))?.index ?? -1
  if (word < 0) return { q: '', tail: t.trim() }
  const after = t.slice(word)
  const next = after.search(/\d/)
  return { q: (next < 0 ? after : after.slice(0, next)).trim(), tail: `${t.slice(0, word)} ${next < 0 ? '' : after.slice(next)}`.trim() }
}

/**
 * Čísla → série. ex rozhoduje, co znamenají (váha × opakování, jen opakování, sekundy, metry),
 * expect = váha, kterou u cviku čekáme, rozhodne případy jako „3x8“ nebo „8x60“.
 * Vrací { sets: [{ kg, n }], kg } – když chybí opakování, je sets prázdné a kg předvyplní pole.
 */
export function readSets(tail, ex, expect = 0) {
  const groups = [...tail.matchAll(/(^|[^\dx])(\d{1,4}(?:[.,]\d{1,2})?(?!\d)(?:kg|[rsmy])?(?:x\d{1,4}(?:[.,]\d{1,2})?(?!\d)(?:kg|[rsmy])?)*)/g)]
    .map((m) => m[2])
    .map((g) => g.split('x').map((p) => ({ v: val(p.match(/^[\d.,]+/)[0]), u: p.replace(/^[\d.,]+/, '') })))
  const heavy = ex.t === 'w' || !!ex.load
  const out = []
  const push = (kg, n, times = 1) => { for (let i = 0; i < times; i++) out.push({ kg: kg || 0, n }) }
  const series = groups.flat().find((x) => x.u === 'y')?.v
  const list = groups.filter((g) => !(g.length === 1 && g[0].u === 'y'))
  const pairs = list.filter((g) => g.length === 2)
  const lone = list.filter((g) => g.length === 1).map((g) => g[0])
  let kg = null

  const noKg = pairs.length === 1 && pairs[0].every((x) => x.u !== 'kg')
  if (noKg && pairs[0][0].v <= 10 && lone.length === 1 && (lone[0].u === 'kg' || (heavy && !lone[0].u && lone[0].v >= 15))) {
    push(lone[0].v, pairs[0][1].v, pairs[0][0].v) // 3x8 60
  } else {
    for (const g of list) {
      if (g.length >= 3) { // 3x8x60, 60x8x3
        let i = g.findIndex((x) => x.u === 'kg')
        if (i < 0) i = g.findIndex((x) => x.v === Math.max(...g.map((y) => y.v)))
        const [a, b] = g.filter((_, k) => k !== i)
        const [s, n] = i === 0 ? [b.v, a.v] : [a.v, b.v]
        push(g[i].v, n, s)
      } else if (g.length === 2) {
        const [a, b] = g
        if (a.u === 'kg' || b.u === 'kg') { kg = (a.u === 'kg' ? a : b).v; push(kg, (a.u === 'kg' ? b : a).v) }
        else if (heavy ? a.v <= 6 && b.v <= 20 && expect > a.v * 2.2 : a.v <= 10) push(heavy ? expect : 0, b.v, a.v) // 3x8 bez váhy
        else {
          const swap = b.v > 30 || (expect > 0 && a.v <= 20 && Math.abs(Math.log(a.v / expect)) > Math.abs(Math.log(b.v / expect)) + 0.7)
          kg = swap ? b.v : a.v
          push(kg, swap ? a.v : b.v)
        }
      } else {
        const [x] = g
        if (x.u === 'kg' || (kg === null && heavy && !x.u)) kg = x.v
        else push(kg, x.v)
      }
    }
  }
  const sets = (series > 1 && out.length === 1 ? Array(series).fill(out[0]) : out)
    .filter((s) => Number.isInteger(s.n) && s.n >= 1 && s.n <= 999 && s.kg >= 0 && s.kg <= 500)
    .slice(0, 12)
    .map((s) => ({ ...s }))
  return { sets, kg: sets.length ? null : kg }
}
