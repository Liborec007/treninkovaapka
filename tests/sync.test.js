import test from 'node:test'
import assert from 'node:assert/strict'
import { decrypt, deriveCached, encrypt, formatCode, newCode, parseCode } from '../lib/crypto.js'
import { mergeData } from '../lib/store.js'

test('kód se dá opsat i s překlepy O/0 a I/1', () => {
  const c = newCode()
  assert.equal(c.length, 20)
  assert.equal(parseCode(formatCode(c)), c)
  assert.equal(parseCode(formatCode(c).toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l')), c)
  assert.equal(parseCode(`https://www.treninkovaapka.cz/app#/garmin/${formatCode(c)}`), c)
  assert.equal(parseCode(`Tady je kód: ${formatCode(c)}, vlož ho do appky.`), c)
  assert.equal(parseCode(`https://www.treninkovaapka.cz/app#/garmin/${c}\n`), c)
  assert.equal(parseCode('Zítra ve tři u nádraží, vezmi i boty'), null)
  assert.equal(parseCode('www.treninkovaapka.cz/a'), null) // rozepsaný odkaz má taky 20 písmen
  assert.equal(parseCode('ABCD'), null)
  assert.equal(parseCode('U'.repeat(20)), null)
  assert.notEqual(newCode(), newCode())
})

test('šifrování: správný kód přečte, cizí ne', async () => {
  const a = await deriveCached(newCode())
  const b = await deriveCached(newCode())
  const data = { ahoj: 'příliš žluťoučký kůň', n: [1, 2.5] }
  const enc = await encrypt(a.key, data)
  assert.deepEqual(await decrypt(a.key, enc), data)
  await assert.rejects(() => decrypt(b.key, enc))
  assert.match(a.id, /^[0-9a-f]{64}$/)
  assert.notEqual(a.id, b.id)
  assert.ok(!Buffer.from(enc).includes('kůň'))
})

const base = { profile: { name: 'A', updatedAt: 1 }, settings: { rest: 90, updatedAt: 1 }, plan: null, planUpdatedAt: 0, sessions: [], weights: [], custom: [] }

test('sloučení dvou telefonů neztratí žádný trénink', () => {
  const a = { ...base, sessions: [{ id: '1', start: 1, updatedAt: 5 }, { id: '2', start: 2, updatedAt: 5 }] }
  const b = { ...base, sessions: [{ id: '3', start: 3, updatedAt: 6 }, { id: '1', start: 1, updatedAt: 9, note: 'novější' }] }
  const m = mergeData(a, b)
  assert.deepEqual(m.sessions.map((s) => s.id), ['1', '2', '3'])
  assert.equal(m.sessions[0].note, 'novější')
  assert.deepEqual(mergeData(b, a).sessions, m.sessions)
})

test('smazání se přenese, starší kopie ho nevrátí', () => {
  const a = { ...base, sessions: [{ id: '1', start: 1, deleted: true, updatedAt: 9 }] }
  const b = { ...base, sessions: [{ id: '1', start: 1, updatedAt: 5 }] }
  assert.equal(mergeData(a, b).sessions[0].deleted, true)
  assert.equal(mergeData(b, a).sessions[0].deleted, true)
})

test('novější plán vyhrává, i když je smazaný', () => {
  const a = { ...base, plan: { id: 'x' }, planUpdatedAt: 5 }
  const b = { ...base, plan: null, planUpdatedAt: 8 }
  assert.equal(mergeData(a, b).plan, null)
  assert.equal(mergeData({ ...b, planUpdatedAt: 3 }, a).plan.id, 'x')
})
