// Kontrola úložiště na ostrém webu: node tests/nazivo.mjs [adresa]
// Píše jen do náhodné schránky s vymyšlenými daty a po sobě ji smaže.
process.env.NEXT_PUBLIC_SITE = process.argv[2] || 'https://www.treninkovaapka.cz'
const { boxCached, newCode } = await import('../lib/crypto.js')
const { emptyBox, openBox, sendToBox } = await import('../lib/box.js')

const web = fetch
let calls = []
globalThis.fetch = async (url, init = {}) => {
  const t = Date.now()
  const res = await web(url, init)
  calls.push(`${init.method || 'GET'} ${res.status} ${Date.now() - t} ms ${res.headers.get('x-etag') || ''}`.trim())
  return res
}

let bad = 0
async function check(name, fn) {
  calls = []
  const out = await fn().catch((e) => `CHYBA ${e.message}`)
  const ok = out === true
  if (!ok) bad++
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${ok ? '' : ` (${out})`}\n       ${calls.join(' | ')}`)
}

const run = (i) => ({ id: 1000 + i, t: 'running', n: `Zkušební běh ${i}`, s: new Date(Date.UTC(2026, 9, 1 + i, 7, i)).toISOString().slice(0, 19), d: 1800 + i * 7, m: 5000 + i * 31, hr: 130 + (i % 25), max: 165, up: i, kcal: 400 + i })
const parcel = (from, n) => ({ who: 'Kontrola', from: 'garmin', activities: Array.from({ length: n }, (_, i) => run(from + i)) })
const code = newCode()

await check('nová schránka se 42 aktivitami', async () => (await sendToBox(code, parcel(0, 42))).ceka === 42)
for (let i = 0; i < 5; i++) await check(`hned nato přidat další (${i + 1}.)`, async () => (await sendToBox(code, parcel(42 + i, 1))).ceka === 43 + i)
await check('přečíst zpátky', async () => (await openBox(code)).data?.activities.length === 47)
await check('smazat', async () => { await emptyBox(code); return (await openBox(code)).error === 'empty' })
await check('hned po smazání poslat znovu', async () => (await sendToBox(code, parcel(0, 3))).ceka === 3)
await emptyBox(code)

// Velká záloha: víc než rok tréninků
const { id } = await boxCached(newCode())
const url = `${process.env.NEXT_PUBLIC_SITE}/api/sync/${id}`
const big = (n) => { const b = crypto.getRandomValues(new Uint8Array(65536)); const out = new Uint8Array(n); for (let i = 0; i < n; i += b.length) out.set(b.subarray(0, Math.min(b.length, n - i)), i); out[0] = 1; return out }
const put = (body, etag) => fetch(url, { method: 'PUT', headers: { 'content-type': 'application/octet-stream', ...(etag ? { 'x-if-match': etag } : { 'x-if-none-match': '*' }) }, body })
await check('záloha 300 kB', async () => (await put(big(300e3))).status === 204)
for (let i = 0; i < 4; i++) await check(`záloha 300 kB, změna ${i + 1}.`, async () => {
  const got = await fetch(url, { cache: 'no-store' })
  const size = (await got.arrayBuffer()).byteLength
  const res = await put(big(300e3 + i + 1), got.headers.get('x-etag'))
  return (size === 300e3 + i && res.status === 204) || `velikost ${size}, zápis ${res.status}`
})
await fetch(url, { method: 'DELETE' })
await check('server dosáhne na Garmin', async () => { const r = await (await fetch(`${process.env.NEXT_PUBLIC_SITE}/api/garmin`)).json(); return [400, 401].includes(r.garmin) || `odpověď ${JSON.stringify(r)}` })
console.log(bad ? `${bad} problémů` : 'vše v pořádku')
process.exitCode = bad ? 1 : 0
