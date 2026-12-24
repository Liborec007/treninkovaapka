import test from 'node:test'
import assert from 'node:assert/strict'
import { phaseSizes, planAt, racePlan, raceTotal, raceWeek, raceWeeks, zoneHints, zonesFromMax } from '../lib/race.js'
import { addDays, dow } from '../lib/dates.js'

const beast = () => racePlan({ kind: 'beast', date: '2027-06-19', start: '2026-10-26' }, 'intermediate')

test('fáze vyjdou stejně jako v makroplánu na 34 týdnů', () => {
  const p = beast()
  assert.equal(raceTotal(p.race), 34)
  const at = (d) => raceWeek(p.race, d)
  assert.equal(at('2026-12-24').no, 9)
  assert.deepEqual([at('2026-12-28').phase, at('2026-12-28').no, at('2026-12-28').i], ['power', 10, 0])
  assert.equal(at('2027-02-21').deload, true)
  assert.equal(at('2027-02-22').phase, 'ocr')
  assert.equal(at('2027-04-19').phase, 'peak')
  assert.equal(at('2027-06-14').phase, 'race')
  assert.equal(at('2027-06-21'), null)
  assert.equal(at('2026-12-24').daysLeft, 177)
})

test('plán se mění podle týdne: práh roste, posilovna v silové fázi jde na 4 až 6 opakování', () => {
  const p = beast()
  const w10 = planAt(p, '2026-12-30')
  assert.equal(w10.days[4].cardio.note.includes('3× 10 min v Z4'), true)
  assert.deepEqual([w10.days[0].items[0].ex, w10.days[0].items[0].lo, w10.days[0].items[0].hi], ['squat', 4, 6])
  assert.equal(w10.days[6].cardio.min, 90)
  assert.equal(planAt(p, '2027-02-10').days[6].cardio.min, 120)
  assert.equal(planAt(p, '2027-02-17').days[4].name, 'Test: 20 minut')
  assert.equal(p.days[0].items[0].lo, 6, 'původní plán se nemění')
})

test('odlehčený týden má míň minut než ten před ním a vrchol je tři týdny před závodem', () => {
  const w = raceWeeks(beast(), 90)
  assert.equal(w.length, 34)
  for (const x of w.filter((y) => y.deload)) assert.ok(x.min < w[x.no - 2].min, `týden ${x.no}`)
  const longs = Array.from({ length: 33 }, (_, k) => planAt(beast(), addDays('2026-10-26', 7 * k)).days[6].cardio.min)
  assert.equal(longs.indexOf(Math.max(...longs)) + 1, 31)
})

test('závodní týden: závod v den závodu, den předtím volno, potom nic', () => {
  const x = planAt(beast(), '2027-06-15')
  const i = dow('2027-06-19')
  assert.equal(x.days[i].name, 'Spartan Beast')
  assert.equal(x.days[i - 1].kind, 'rest')
  assert.equal(x.days[6].kind, 'rest')
  assert.equal(x.days[0].name, 'Lehce celé tělo')
  assert.ok(x.days[0].items.every((it) => it.sets === 2))
})

test('krátká příprava se vejde do jakéhokoli počtu týdnů', () => {
  for (let total = 1; total <= 60; total++) {
    const s = phaseSizes(total)
    assert.equal(s.base + s.power + s.ocr + s.peak, total - 1, `${total}`)
    assert.ok(Object.values(s).every((v) => v >= 0))
    const p = racePlan({ kind: 'sprint', date: addDays('2027-01-06', 7 * (total - 1)), start: '2027-01-04' }, 'beginner')
    for (let k = 0; k < total; k++) {
      const x = planAt(p, addDays('2027-01-04', 7 * k))
      assert.ok(x.week, `týden ${k + 1} z ${total}`)
      for (const d of x.days) if (d.cardio) assert.ok(d.cardio.min >= 20 && d.cardio.note && d.name)
    }
  }
})

test('zóny: s tepem ukáže čísla, bez něj popis', () => {
  assert.deepEqual(zoneHints('Celé v Z2.', { max: 193, z: [110, 127, 145, 156, 166] }), [{ n: 2, text: '127–144 tepů' }])
  assert.equal(zoneHints('4× v Z5', null)[0].text, 'naplno, nemluvíš')
  assert.deepEqual(zonesFromMax(200).z, [100, 120, 140, 160, 180])
})
