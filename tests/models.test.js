import test from 'node:test'
import assert from 'node:assert/strict'
import { withModel } from '../lib/server/models.js'

const denied = (code) => Object.assign(new Error('nejde'), { statusCode: code })

test('když první model není na účtu dostupný, nastoupí druhý a první se chvíli nezkouší', async () => {
  const calls = []
  const call = async (m) => { calls.push(m); if (m === 'drahy') throw denied(403); return `ok ${m}` }
  assert.equal(await withModel(call, ['drahy', 'zdarma'], 1000), 'ok zdarma')
  assert.equal(await withModel(call, ['drahy', 'zdarma'], 2000), 'ok zdarma')
  assert.deepEqual(calls, ['drahy', 'zdarma', 'zdarma'])
  await withModel(call, ['drahy', 'zdarma'], 1000 + 11 * 60e3)
  assert.deepEqual(calls.slice(3), ['drahy', 'zdarma'])
})

test('jiná chyba než zamítnutí se neschovává za druhý model', async () => {
  const calls = []
  await assert.rejects(withModel(async (m) => { calls.push(m); throw denied(500) }, ['a', 'b'], 1), { statusCode: 500 })
  assert.deepEqual(calls, ['a'])
})

test('poslední model se nikdy nezamyká, aby po doplnění karty začal hned fungovat', async () => {
  let ok = false
  const call = async (m) => { if (!ok) throw denied(403); return m }
  await assert.rejects(withModel(call, ['c', 'd'], 1), { statusCode: 403 })
  ok = true
  assert.equal(await withModel(call, ['c', 'd'], 2), 'd')
})
