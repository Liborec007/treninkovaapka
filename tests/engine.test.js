import test from 'node:test'
import assert from 'node:assert/strict'
import { EX } from '../lib/exercises.js'
import * as E from '../lib/engine.js'
import { addDays, dow, isoWeek, weekStart, diffDays } from '../lib/dates.js'
import { parseNum, pace, plural, tons } from '../lib/format.js'
import { buildPlanOffline, planFromTemplate, TEMPLATES, trainingDays } from '../lib/templates.js'

const T = '2026-12-24' // čtvrtek
let seq = 0
const session = (date, items, extra = {}) => ({
  id: 's' + ++seq, kind: 'strength', name: 'Test', date, start: Date.parse(date + 'T10:00:00'), dur: 3600,
  items: Object.entries(items).map(([ex, sets]) => ({ ex, sets: sets.map(([kg, n]) => ({ kg, n })) })), ...extra,
})
const bench = { lo: 6, hi: 8, sets: 4, kg: 40 }
const hist = (...s) => E.exerciseHistory(s, 'bench')
const sug = (h, t = bench, ex = EX.bench) => E.suggest(ex, t, h, { today: T, map: EX })

test('týden začíná pondělím a přežije změnu času i roku', () => {
  assert.equal(dow(T), 3)
  assert.equal(weekStart(T), '2026-12-21')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(diffDays('2026-10-24', '2026-10-26'), 2)
  assert.equal(diffDays('2027-03-27', '2027-03-29'), 2)
  assert.deepEqual(isoWeek('2026-12-31'), { year: 2026, week: 53 })
  assert.deepEqual(isoWeek('2027-01-04'), { year: 2027, week: 1 })
})

test('čísla: česká čárka, tempo, skloňování', () => {
  assert.equal(parseNum('62,5'), 62.5)
  assert.equal(parseNum(' 1 200 '), 1200)
  assert.equal(parseNum(''), null)
  assert.equal(parseNum('abc'), null)
  assert.equal(pace(30, 5), '6:00 /km')
  assert.equal(pace(29.99, 5), '6:00 /km')
  assert.equal(plural(1, 'série', 'série', 'sérií'), 'série')
  assert.equal(plural(5, 'a', 'b', 'c'), 'c')
  assert.equal(tons(12340).replace(/\s/g, ' '), '12,3 t')
})

test('bez historie jen poradí, jak najít váhu', () => {
  const s = sug([])
  assert.equal(s.dir, 'new')
  assert.equal(s.kg, 40)
})

test('všechny série na horní hranici → přidat', () => {
  const s = sug(hist(session('2026-12-20', { bench: [[60, 8], [60, 8], [60, 8], [60, 8]] })))
  assert.equal(s.dir, 'up')
  assert.equal(s.kg, 62.5)
})

test('jedna série pod horní hranicí → zůstat a přidat opakování', () => {
  const s = sug(hist(session('2026-12-20', { bench: [[60, 8], [60, 8], [60, 7], [60, 6]] })))
  assert.equal(s.dir, 'hold')
  assert.equal(s.kg, 60)
  assert.equal(s.n, 7)
})

test('třikrát stejná váha v rozsahu → přidat', () => {
  const x = [[60, 7], [60, 7], [60, 6]]
  const s = sug(hist(session('2026-12-10', { bench: x }), session('2026-12-15', { bench: x }), session('2026-12-20', { bench: x })))
  assert.equal(s.dir, 'up')
  assert.equal(s.kg, 62.5)
})

test('třikrát stejná váha, ale pod rozsahem → nepřidávat, ubrat', () => {
  const x = [[60, 5], [60, 4], [60, 4]]
  const s = sug(hist(session('2026-12-10', { bench: x }), session('2026-12-15', { bench: x }), session('2026-12-20', { bench: x })))
  assert.equal(s.dir, 'down')
  assert.equal(s.kg, 55)
})

test('po třech týdnech pauzy začít lehčeji', () => {
  const s = sug(hist(session('2026-11-28', { bench: [[60, 8], [60, 8], [60, 8], [60, 8]] })))
  assert.equal(s.dir, 'back')
  assert.ok(s.kg < 60)
})

test('rozcvičovací série doporučení neovlivní', () => {
  const s = sug(hist(session('2026-12-20', { bench: [[20, 12], [40, 8], [60, 8], [60, 8], [60, 8]] })))
  assert.equal(s.dir, 'up')
  assert.equal(s.kg, 62.5)
})

test('vlastní váha: těžší varianta, závaží, výdrž', () => {
  const p = E.suggest(EX.pushup, { lo: 8, hi: 15, sets: 3 }, E.exerciseHistory([session('2026-12-20', { pushup: [[0, 15], [0, 15], [0, 15]] })], 'pushup'), { today: T, map: EX })
  assert.equal(p.dir, 'variant')
  assert.equal(p.next, 'pushup-feet')
  const u = E.suggest(EX.pullup, { lo: 5, hi: 8, sets: 3 }, E.exerciseHistory([session('2026-12-20', { pullup: [[0, 8], [0, 8], [0, 8]] })], 'pullup'), { today: T, map: EX })
  assert.equal(u.dir, 'up')
  assert.equal(u.kg, 2.5)
  const w = E.suggest(EX.plank, { lo: 30, hi: 60, sets: 3 }, E.exerciseHistory([session('2026-12-20', { plank: [[0, 40], [0, 35], [0, 30]] })], 'plank'), { today: T, map: EX })
  assert.equal(w.dir, 'hold')
  assert.equal(w.n, 35)
})

test('u žádného cviku nevznikne nesmyslné doporučení', () => {
  for (const ex of Object.values(EX)) {
    for (const [kg, n] of [[0, 1], [5, 5], [20, 12], [100, 30]]) {
      for (const reps of [1, 2, 3]) {
        const s = Array.from({ length: reps }, (_, i) => session(addDays('2026-12-10', i * 4), { [ex.id]: [[kg, n], [kg, n], [kg, n]] }))
        const r = E.suggest(ex, { lo: 8, hi: 12, sets: 3, kg: 20 }, E.exerciseHistory(s, ex.id), { today: T, map: EX })
        assert.ok(Number.isFinite(r.kg) && r.kg >= 0, ex.id)
        assert.ok(Number.isFinite(r.n) && r.n > 0, ex.id)
        assert.ok(!/undefined|NaN|null| {2}/.test(r.text), `${ex.id}: ${r.text}`)
        if (r.dir === 'up') assert.ok(r.kg > kg || r.n > n, `${ex.id} up bez posunu`)
        if (r.dir === 'down') assert.ok(r.kg < kg || kg === 0, `${ex.id} down bez poklesu`)
      }
    }
  }
})

test('rekordy: aktuální proti prvnímu tréninku', () => {
  const s = [session('2026-10-01', { bench: [[45, 8]] }), session('2026-11-15', { bench: [[70, 5]] }), session('2026-12-15', { bench: [[67.5, 8]] })]
  const [r] = E.personalRecords(s, EX)
  assert.equal(r.best.kg, 70)
  assert.equal(r.date, '2026-11-15')
  assert.equal(r.gain, 25)
  assert.equal(r.pct, 56)
})

test('nový rekord se pozná, první trénink se jako rekord nehlásí', () => {
  const a = session('2026-12-01', { bench: [[60, 8]] })
  const b = session('2026-12-08', { bench: [[62.5, 6]], squat: [[80, 5]] })
  assert.equal(E.newRecords(a, [a, b], EX).length, 0)
  const r = E.newRecords(b, [a, b], EX)
  assert.equal(r.length, 1)
  assert.equal(r[0].ex.id, 'bench')
})

test('průměrný nárůst váhy za měsíc', () => {
  const s = [session('2026-10-01', { bench: [[50, 8]], squat: [[60, 8]] }), session('2026-12-01', { bench: [[60, 8]], squat: [[100, 5]] })]
  const g = E.gainStats(s, EX, T)
  assert.equal(g.top[0].ex.id, 'squat')
  assert.equal(g.heaviest.kg, 100)
  assert.ok(Math.abs(g.perMonth - 25 / (61 / 30.4)) < 0.01)
  assert.equal(E.gainStats([s[0]], EX, T).perMonth, null)
})

test('týden, cíle a série týdnů', () => {
  const s = [session('2026-12-21', { bench: [[60, 10], [60, 10]] }), session('2026-12-23', { squat: [[100, 5]] }), session('2026-12-20', { bench: [[60, 10]] })]
  const w = E.weekSummary(s, EX, T)
  assert.equal(w.count, 2)
  assert.equal(w.volume, 1700)
  assert.equal(w.days[0].volume, 1200)
  const weeks = [0, 7, 14, 28].flatMap((d) => [session(addDays('2026-12-14', -d), { bench: [[50, 5]] }), session(addDays('2026-12-16', -d), { bench: [[50, 5]] })])
  assert.equal(E.weekStreak(weeks, 2, T), 3)
  assert.equal(E.weekStreak(weeks, 3, T), 0)
  assert.equal(E.weekStreak([], 3, T), 0)
})

test('smazané tréninky se nikam nepočítají', () => {
  const s = [session('2026-12-21', { bench: [[60, 10]] }, { deleted: true })]
  assert.equal(E.weekSummary(s, EX, T).count, 0)
  assert.equal(E.personalRecords(s, EX).length, 0)
  assert.equal(E.exerciseHistory(s, 'bench').length, 0)
})

test('rady: tři dny po sobě → odpočinek', () => {
  const plan = planFromTemplate(TEMPLATES[0], 'beginner')
  const st = { plan, settings: { rest: 90, goals: {} }, sessions: ['2026-12-21', '2026-12-22', '2026-12-23'].map((d) => session(d, { bench: [[60, 10], [60, 10], [60, 10], [60, 10]] })) }
  const tips = E.coachTips(st, EX, T)
  assert.ok(tips.some((t) => t.kind === 'rest'))
  assert.ok(tips.some((t) => t.kind === 'up' && t.title === 'Bench press'))
  assert.equal(E.coachTips({ plan: null, settings: { rest: 90, goals: {} }, sessions: [] }, EX, T).length, 0)
})

test('náhradní plán bez AI sedí na dny a prostředí', () => {
  for (const env of ['g', 'h', 'o']) for (const goal of ['strength', 'muscle', 'fat', 'fitness']) for (const days of [[0], [1, 4], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]]) {
    const p = buildPlanOffline({ goal, level: 'beginner', env, days, minutes: 45 })
    assert.equal(p.days.length, 7)
    assert.equal(trainingDays(p), days.length)
    for (const d of p.days) for (const it of d.items || []) assert.ok(EX[it.ex].env.includes(env), `${env} ${it.ex}`)
  }
})
