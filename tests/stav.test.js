import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays, dayKey } from '../lib/dates.js'
import { advise, coachTips, exerciseHistory, nextUp, personalRecords, targetFor, weekStreak, weekSummary, weeklyGoals } from '../lib/engine.js'
import { readSets, splitEntry } from '../lib/entry.js'
import { EQUIPMENT, exerciseMap, EXERCISES, muscleName, nameHit, rankExercises, searchExercises, targetOf } from '../lib/exercises.js'
import { brake, strain } from '../lib/load.js'
import { addTest, addWeight, deleteSession, finishWorkout, getState, hydrate, logSets, mergeData, pickExercise, resetAll, setPlan, startWorkout, syncable, takeDelivery, writeLater } from '../lib/store.js'
import { plannedNext, racePlan } from '../lib/race.js'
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

// ---- Zjednodušený zápis ----

const setsOf = (text, ex, expect) => { const { q, tail } = splitEntry(text); return [q, readSets(tail, ex, expect).sets.map((s) => `${s.kg}x${s.n}`).join(' ')] }

test('rychlý zápis přečte běžné způsoby, jak lidé série píšou', () => {
  const w = { t: 'w' }
  const b = { t: 'b' }
  for (const [text, ex, expect, q, sets] of [
    ['benč 60x8', w, 60, 'benč', '60x8'],
    ['Dřep 3x8 80 kg', w, 0, 'dřep', '80x8 80x8 80x8'],
    ['benč 62,5 × 6', w, 60, 'benč', '62.5x6'],
    ['benč 60 kg 8 8 7', w, 60, 'benč', '60x8 60x8 60x7'],
    ['benč 60x8 65x6', w, 60, 'benč', '60x8 65x6'],
    ['benč 60 krát 8', w, 60, 'benč', '60x8'],
    ['benč 8x60', w, 60, 'benč', '60x8'],
    ['benč 3x8', w, 60, 'benč', '60x8 60x8 60x8'],
    ['60x8 benč', w, 60, 'benč', '60x8'],
    ['mrtvý tah 5x3x100kg', w, 0, 'mrtvý tah', '100x3 100x3 100x3 100x3 100x3'],
    ['shyby 8,8,7', b, 0, 'shyby', '0x8 0x8 0x7'],
    ['shyby 3x8', b, 0, 'shyby', '0x8 0x8 0x8'],
    ['plank 45 s', { t: 't' }, 0, 'plank', '0x45'],
    ['farmář 24kg 40m', { t: 'd', load: true }, 0, 'farmář', '24x40'],
    ['benč', w, 60, 'benč', ''],
    ['benč 999999x8', w, 60, 'benč', ''],
  ]) assert.deepEqual(setsOf(text, ex, expect), [q, sets], text)
  assert.equal(readSets('60', w).kg, 60) // jen váha: opakování se doptá
})

test('u běžných slov vyhraje základní cvik', () => {
  for (const [q, id] of [['benč', 'bench'], ['dřep', 'squat'], ['shyby', 'pullup'], ['kliky', 'pushup'], ['mrtvý tah', 'deadlift'], ['plank', 'plank'], ['leg press', 'legpress']]) assert.equal(rankExercises(searchExercises(map, { q }), q)[0].id, id, q)
  assert.equal(rankExercises(searchExercises(map, { q: 'dřep' }), 'dřep', new Map([['bss', 9]]))[0].id, 'squat')
  assert.equal(rankExercises(searchExercises(map, { q: 'kladka' }), 'kladka', new Map([['cable-row', 9]]))[0].id, 'cable-row') // jinak rozhodne, co člověk dělá
})

const gym = (id, date, sets, extra = {}) => ({ id, kind: 'strength', name: 'Posilovna', date, start: new Date(`${date}T17:00`).getTime(), dur: 3000, items: [{ ex: 'bench', lo: 6, hi: 8, sets: sets.map(([kg, n]) => ({ kg, n })) }], updatedAt: 1, ...extra })
const next = (sessions, opts) => { const hist = exerciseHistory(sessions, 'bench'); return advise(map.bench, targetFor(map.bench, hist), hist, { today: '2026-12-24', map, ...opts }) }

test('kolik příště: přidat, zopakovat, zkusit víc při stagnaci', () => {
  assert.equal(next([gym('a', '2026-12-21', [[60, 8], [60, 8], [60, 8]])]).kg, 62.5)
  assert.deepEqual([next([gym('a', '2026-12-21', [[60, 8], [60, 7]])]).kg, next([gym('a', '2026-12-21', [[60, 8], [60, 7]])]).dir], [60, 'hold'])
  const hard = [gym('a', '2026-12-21', [[60, 8], [60, 8]], { rpe: 4 })]
  assert.deepEqual([next(hard).dir, next(hard).kg], ['hold', 60])
  assert.equal(next([gym('a', '2026-12-21', [[60, 7], [60, 7]], { rpe: 1 })]).kg, 62.5) // bylo to lehké
  const stuck = next(['2026-12-15', '2026-12-18', '2026-12-21'].map((d, i) => gym(`s${i}`, d, [[60, 7], [60, 6]])))
  assert.equal(stuck.kg, 62.5)
  assert.match(stuck.text, /stojíš na místě/)
  // kdo cvičí pětky, tomu appka neubírá kvůli rozsahu 8 až 12
  const fives = [gym('a', '2026-12-18', [[100, 5], [100, 5]]), gym('b', '2026-12-21', [[100, 5], [100, 5]])].map((s) => ({ ...s, items: [{ ...s.items[0], lo: undefined, hi: undefined }] }))
  assert.equal(next(fives).kg, 102.5)
})

test('přetížení z hodinek: uber, nepřidávej, šetři nohy', () => {
  const day = (n) => addDays('2026-12-24', -n)
  const go = (n, min, hr) => ({ id: `r${n}`, src: 'garmin', kind: 'cardio', name: 'Běh', date: day(n), start: -n, dur: min * 60, hr, cardio: { type: 'run', min, hr }, updatedAt: 1 })
  const base = [27, 25, 22, 20, 18, 15, 13, 11, 8].map((n) => go(n, 40, 140))
  const st = (sessions, advice = null) => strain({ sessions, advice, profile: { hr: { z: [96, 115, 134, 153, 172], max: 191 } } }, '2026-12-24')
  const bench = [gym('a', '2026-12-21', [[60, 8], [60, 8], [60, 8]])]
  assert.equal(st([...base, go(5, 40, 140), go(3, 40, 140)]).level, 'ok')
  const high = st([...base, go(5, 80, 158), go(3, 80, 158), go(2, 80, 158)])
  assert.equal(high.level, 'high')
  assert.deepEqual([next(bench, { strain: high }).dir, next(bench, { strain: high }).kg], ['ease', 55])
  assert.match(next(bench, { strain: high }).text, /za posledních 7 dní/)
  assert.equal(next(bench, { strain: { level: 'raised', why: 'zátěž roste' } }).kg, 60)
  assert.equal(st([go(3, 40, 140)]).level, 'none') // málo dat, appka nic netvrdí
  assert.equal(st([go(27, 20, 130), go(26, 20, 130), go(5, 30, 130), go(4, 30, 130), go(3, 30, 130), go(1, 30, 130)]).level, 'ok') // pár tréninků po pauze
  assert.equal(st(base, { date: '2026-12-24', level: 'rest' }).level, 'high')
  assert.equal(st(base, { date: '2026-12-23', level: 'rest' }).level, 'ok') // včerejší rada už neplatí
  const hike = st([...base, go(5, 40, 140), { ...go(1, 180, 110), name: 'Túra', cardio: { type: 'walk', min: 180, hr: 110 } }])
  assert.equal(brake(map.bench, { ...hike, level: 'ok' }), null)
  assert.match(brake(map.squat, { ...hike, level: 'ok' }).why, /Túra/)
})

test('zápis v posilovně: výběr cviku, série, uložení a rozsah podle skutečnosti', () => {
  startWorkout({ name: 'Posilovna', env: 'g', items: [] })
  assert.equal(getState().active.picking, true)
  pickExercise(map['row-mc'])
  logSets([{ kg: 40, n: 10 }, { kg: 40, n: 10 }])
  logSets([{ kg: 40, n: 9 }])
  pickExercise(map.plank) // vybraný, ale nezapsaný cvik se neuloží
  pickExercise(map['row-mc'])
  assert.equal(getState().active.items.length, 2)
  const id = finishWorkout()
  const s = getState().sessions.find((x) => x.id === id)
  assert.deepEqual(s.items.map((it) => [it.ex, it.lo, it.hi, it.sets.length]), [['row-mc', 7, 10, 3]])
  assert.equal(s.name, 'Posilovna')
  assert.ok(nextUp(getState(), map, s.date).some((x) => x.ex.id === 'row-mc' && x.r.kg === 40))
})

test('kdo si v den z plánu cvičí svoje, plán tím nesplní', () => {
  const day = { kind: 'strength', name: 'Síla A', env: 'g', items: [{ ex: 'squat', sets: 3, lo: 6, hi: 8, kg: 40 }] }
  startWorkout(day, 3, '2026-12-24')
  pickExercise(map.bench)
  logSets([{ kg: 60, n: 8 }])
  let s = getState().sessions.find((x) => x.id === finishWorkout()) || getState().sessions.at(-1)
  assert.deepEqual([s.name, s.forDate, s.dayIdx], ['Posilovna', undefined, null])
  startWorkout(day, 3, '2026-12-24')
  logSets([{ kg: 40, n: 8 }])
  s = getState().sessions.find((x) => x.id === finishWorkout()) || getState().sessions.at(-1)
  assert.deepEqual([s.name, s.forDate, s.items[0].of], ['Síla A', '2026-12-24', 3])
})

test('cviky se dopíšou k tréninku, který zapsaly hodinky', () => {
  resetAll()
  const day = dayKey()
  const act = { id: 501, t: 'strength_training', n: 'Silový trénink', s: `${day} 09:27:49`, d: 3745, hr: 115, max: 153 }
  takeDelivery({ activities: [act], at: 1000 }, { box: 'A'.repeat(20) })
  assert.equal(getState().settings.boxAt, 1000)
  writeLater(getState().sessions[0])
  pickExercise(map.bench)
  logSets([{ kg: 60, n: 8 }, { kg: 60, n: 8 }])
  assert.equal(getState().active.restEnd, null)
  assert.equal(finishWorkout(), 'g501')
  const [x] = getState().sessions
  assert.deepEqual([getState().sessions.length, x.dur, x.hr, x.items[0].sets.length], [1, 3745, 115, 2])
  takeDelivery({ activities: [act], at: 2000 }, { box: 'A'.repeat(20) })
  assert.equal(getState().sessions.length, 1)
  assert.equal(getState().sessions[0].items.length, 1)

  // Záznam mezitím zmizel na jiném zařízení: zapsané série se neztratí
  writeLater(x)
  pickExercise(map.squat)
  logSets([{ kg: 80, n: 5 }])
  deleteSession('g501')
  const id = finishWorkout()
  const y = getState().sessions.find((z) => z.id === id)
  assert.ok(id !== 'g501' && y.items[0].ex === 'squat' && y.dur === 3745 && y.date === day)
})

test('rada na příště se řídí týdnem, ve kterém cvik přijde na řadu', () => {
  const plan = racePlan({ kind: 'beast', date: '2027-06-19', start: '2026-10-26' })
  const same = plannedNext(plan, '2026-12-21').squat // pondělí, dřep je ještě v základu
  const next = plannedNext(plan, '2026-12-24').squat // čtvrtek, dřep přijde až další pondělí v silové fázi
  assert.ok(same && next)
  assert.deepEqual([next.lo, next.hi], [4, 6])
  assert.notDeepEqual([same.lo, same.hi], [next.lo, next.hi])
  assert.deepEqual(plannedNext(null), {})
})
