import test from 'node:test'
import assert from 'node:assert/strict'
import { coachTips, personalRecords, weekStreak, weekSummary, weeklyGoals } from '../lib/engine.js'
import { EQUIPMENT, exerciseMap, EXERCISES, muscleName, nameHit, searchExercises, targetOf } from '../lib/exercises.js'
import { addTest, addWeight, getState, hydrate, mergeData, setPlan, syncable, takeDelivery } from '../lib/store.js'
import { emptyDay } from '../lib/templates.js'

const map = exerciseMap([])
const run = { id: 'g1', kind: 'cardio', name: 'Běh', date: '2026-12-20', start: 1, dur: 1800, cardio: { type: 'run', min: 30, km: 5 }, updatedAt: 1 }

test('prázdný vlastní plán nesmí zaseknout domovskou obrazovku', () => {
  const plan = { id: 'p', name: 'Můj plán', source: 'custom', days: Array.from({ length: 7 }, emptyDay) }
  const state = { plan, sessions: [run], settings: { goals: {}, rest: 90 }, profile: {}, custom: [] }
  const goals = weeklyGoals(state, map, '2026-12-24')
  assert.equal(goals.workouts, 3)
  assert.equal(goals.minutes, 180)
  assert.equal(weekStreak([run], 0, '2026-12-24'), 0)
  assert.equal(weekStreak([run], goals.workouts, '2026-12-24'), 0)
  assert.ok(Array.isArray(coachTips(state, map, '2026-12-24')))
  assert.equal(weekSummary([run], map, '2026-12-24').count, 0)
  assert.ok(personalRecords([run], map))
})

test('neúplná data z úložiště appku neshodí', () => {
  assert.equal(hydrate(null).plan, null)
  assert.equal(hydrate({ plan: { name: 'x', days: [] } }).plan, null)
  assert.equal(hydrate({ plan: { days: Array.from({ length: 7 }, emptyDay) } }).plan.days.length, 7)
  assert.equal(hydrate({ active: { name: 'x' } }).active, null)
  const { active } = hydrate({ active: { focus: 9, items: [{ ex: 'squat', sets: [] }] } })
  assert.equal(active.focus, 0)
  assert.deepEqual(active.items[0].hint, {})
})

test('hledání cviků zná i běžná slova a přesný název dává první', () => {
  const find = (q) => searchExercises(map, { q }).sort((a, b) => nameHit(b, q) - nameHit(a, q)).map((e) => e.id)
  assert.equal(find('peck deck')[0], 'pec-deck')
  assert.equal(find('benč')[0], 'bench')
  assert.equal(find('rdl')[0], 'rdl')
  for (const q of ['prsa', 'břicho', 'zadek', 'bicák', 'nohy stroj', 'triceps kladka']) assert.ok(find(q).length, q)
  // jiná koncovka a stroje, které stojí v každé posilovně
  for (const [q, id] of [['rameno', 'ohp'], ['stehno', 'squat'], ['tricáky', 'pushdown'], ['hrazda', 'deadhang'], ['lano', 'rope'], ['abduktory', 'abductor'], ['vnitřní stehna', 'adductor'], ['multipress', 'smith-squat']]) assert.ok(find(q).includes(id), q)
  assert.ok(!find('lano').includes('plank'))
  assert.equal(find('xyz').length, 0)
})

test('každý cvik má partii, náčiní, radu a rozumný cíl', () => {
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, EXERCISES.length)
  assert.equal(new Set(EXERCISES.map((e) => e.n)).size, EXERCISES.length)
  for (const e of EXERCISES) {
    const [sets, lo, hi] = targetOf(e)
    assert.ok(muscleName(e) && EQUIPMENT[e.eq] && e.cue && sets > 0 && lo <= hi, e.id)
    assert.ok(e.t !== 'w' || e.kg > 0, `${e.id}: chybí startovní váha`)
    assert.ok(!e.next || map[e.next], `${e.id}: těžší varianta neexistuje`)
  }
  assert.deepEqual(targetOf({ t: undefined }), [3, 8, 12]) // neznámý cvik nic neshodí
})

test('oprava váhy a testu ve stejný den se po spojení se zálohou nezdvojí', () => {
  addWeight('2026-12-24', 82)
  addTest('pullups', '2026-12-24', 8)
  const backup = structuredClone(syncable(getState()))
  addWeight('2026-12-24', 83)
  addTest('pullups', '2026-12-24', 12)
  const m = mergeData(syncable(getState()), backup)
  assert.deepEqual(m.weights.filter((w) => !w.deleted).map((w) => w.kg), [83])
  assert.deepEqual(m.tests.filter((t) => !t.deleted).map((t) => t.v), [12])
})

test('nahrazený plán jde vrátit, úprava téhož plánu ho nepřepíše', () => {
  const plan = (id, kind) => ({ id, name: id, days: Array.from({ length: 7 }, () => ({ kind, name: 'x', items: [] })) })
  setPlan(plan('spartan', 'strength'))
  setPlan({ ...getState().plan, name: 'Spartan 2027' })
  assert.equal(getState().lastPlan, null)
  setPlan(plan('prazdny', 'rest'))
  assert.equal(getState().lastPlan.name, 'Spartan 2027')
  setPlan(getState().lastPlan)
  assert.equal(getState().plan.id, 'spartan')
  assert.equal(getState().lastPlan.id, 'spartan') // prázdný plán se nepamatuje
})

test('příprava na závod z hodinek původní plán jen odloží', () => {
  setPlan({ id: 'muj', name: 'Můj týden', days: Array.from({ length: 7 }, () => ({ kind: 'strength', name: 'x', items: [] })) })
  const race = { kind: 'beast', date: '2027-06-19', start: '2026-10-26', name: 'Spartan Beast' }
  takeDelivery({ activities: [], race })
  assert.equal(getState().plan.id, 'muj') // bez souhlasu se plán nemění
  takeDelivery({ activities: [], race }, { plan: true })
  assert.equal(getState().plan.race.date, '2027-06-19')
  assert.equal(getState().lastPlan.name, 'Můj týden')
})

test('rady kouče: hodinky bez cviků nic netvrdí o partiích, jedna série není všechny', () => {
  const day = (i) => `2026-12-${String(i).padStart(2, '0')}`
  const watch = Array.from({ length: 8 }, (_, i) => ({ id: `w${i}`, kind: 'strength', name: 'Silový trénink', date: day(1 + i * 3), start: i, dur: 1800, items: [], updatedAt: 1 }))
  const items = [{ ex: 'squat', sets: 2, lo: 6, hi: 8, kg: 40 }]
  const plan = { id: 'p', name: 'P', days: Array.from({ length: 7 }, (_, i) => (i === 0 ? { kind: 'strength', name: 'A', items } : emptyDay())) }
  const state = (sessions) => ({ plan, sessions, settings: { goals: {}, rest: 90 }, profile: {}, custom: [] })
  assert.equal(coachTips(state(watch), map, '2026-12-24').filter((t) => t.kind === 'muscle').length, 0)
  const done = (n) => ({ id: 'x', kind: 'strength', name: 'A', date: day(23), start: 99, dur: 1800, items: [{ ex: 'squat', lo: 6, hi: 8, sets: Array.from({ length: n }, () => ({ kg: 40, n: 8 })) }], updatedAt: 1 })
  assert.ok(!coachTips(state([done(1)]), map, '2026-12-24').some((t) => t.kind === 'up'))
  const up = coachTips(state([done(2)]), map, '2026-12-24').find((t) => t.kind === 'up')
  assert.match(up.text, /^Naposledy .* Příště nalož/)
})
