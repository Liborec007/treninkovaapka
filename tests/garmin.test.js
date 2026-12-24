import test from 'node:test'
import assert from 'node:assert/strict'
import { fromConnect, garminType, hrvAdvice, mergeActivities, mergeParcel, mergeVo2, readParcel, toSession } from '../lib/garmin.js'
import { suggest } from '../lib/engine.js'
import { EX } from '../lib/exercises.js'

const run = { id: 1, t: 'trail_running', n: 'Komorní Lhotka Běh po stezce', s: '2026-12-13 08:53:32', d: 3029, m: 5734.58, hr: 152, max: 183, up: 321, kcal: 679 }
const gym = { id: 2, t: 'strength_training', n: 'Silový trénink', s: '2026-12-23 09:32:27', d: 2326, m: 0, hr: 121, max: 164 }

test('druhy aktivit z hodinek', () => {
  const pairs = { running: 'run', trail_running: 'run', treadmill_running: 'treadmill', hiking: 'walk', road_biking: 'bike', lap_swimming: 'swim', strength_training: 'strength', yoga: 'stretch', resort_skiing: 'other', indoor_cardio: 'hiit' }
  for (const [k, v] of Object.entries(pairs)) assert.equal(garminType(k), v, k)
})

test('běh z hodinek se převede na záznam', () => {
  const s = toSession(run)
  assert.deepEqual([s.kind, s.date, s.cardio.km, s.cardio.min, s.cardio.elev, s.cardio.hr], ['cardio', '2026-12-13', 5.73, 50.5, 321, 152])
  assert.equal(toSession({ ...run, d: 20 }), null, 'omylem spuštěná aktivita se vynechá')
  assert.equal(toSession({ id: 9, t: 'running', s: 'nesmysl', d: 900 }), null)
})

test('opakovaný příjem nic nezdvojí a smazané se nevrátí', () => {
  const a = mergeActivities([], [run, gym])
  assert.deepEqual([a.added, a.sessions.length], [2, 2])
  const b = mergeActivities(a.sessions, [run, gym])
  assert.deepEqual([b.added, b.paired, b.sessions.length], [0, 0, 2])
  const deleted = a.sessions.map((s) => (s.id === 'g1' ? { id: 'g1', start: s.start, date: s.date, deleted: true } : s))
  assert.equal(mergeActivities(deleted, [run]).added, 0)
})

const mine = { id: 'x', kind: 'strength', name: 'Tah a záda', date: '2026-12-23', start: new Date('2026-12-23T09:35:00').getTime(), dur: 2200, items: [{ ex: 'deadlift', sets: [{ kg: 80, n: 5 }] }], updatedAt: 5 }

test('posilovna zapsaná v appce se spáruje s hodinkami a doplní se tep', () => {
  const r = mergeActivities([mine], [gym])
  assert.deepEqual([r.added, r.paired, r.sessions.length], [0, 1, 1])
  assert.deepEqual([r.sessions[0].hr, r.sessions[0].garmin, r.sessions[0].items.length], [121, 'g2', 1])
})

test('když appka dostane hodinky dřív než ruční zápis, spáruje se to zpětně', () => {
  const first = mergeActivities([], [gym]).sessions
  const r = mergeActivities([...first, mine], [])
  assert.equal(r.paired, 1)
  assert.deepEqual(r.sessions.filter((s) => !s.deleted).map((s) => [s.id, s.hr]), [['x', 121]])
})

test('dva různé tréninky v jeden den zůstanou oba', () => {
  const evening = { ...gym, id: 3, s: '2026-12-23 18:00:00' }
  assert.equal(mergeActivities([mine], [gym, evening]).sessions.length, 2)
})

test('VO2max podle dní, novější hodnota přepíše', () => {
  const a = mergeVo2([], [{ date: '2026-12-01', v: 46.1 }, { date: '2026-11-01', v: 44 }])
  assert.deepEqual(a.map((x) => x.v), [44, 46.1])
  assert.equal(mergeVo2(a, [{ date: '2026-12-01', v: 46.6 }]).at(-1).v, 46.6)
})

test('nová fáze s jiným počtem opakování přepočítá váhu', () => {
  const hist = [{ date: '2026-12-21', start: 1, lo: 6, hi: 8, sets: Array(4).fill({ kg: 80, n: 8 }), top: 80, best: { kg: 80, n: 8 } }]
  const heavy = suggest(EX.squat, { lo: 4, hi: 6, sets: 4 }, hist, { today: '2026-12-28' })
  assert.deepEqual([heavy.dir, heavy.kg], ['up', 85])
  const light = suggest(EX.squat, { lo: 12, hi: 15, sets: 3 }, hist, { today: '2026-12-28' })
  assert.deepEqual([light.dir, light.kg], ['down', 67.5])
  assert.equal(suggest(EX.squat, { lo: 6, hi: 8, sets: 4 }, hist, { today: '2026-12-28' }).kg, 85)
})

test('nevyzvednutá zásilka se doplní, nic se neztratí ani nezdvojí', () => {
  const a = mergeParcel(null, { who: 'Libor', activities: [run], vo2: [{ date: '2026-12-01', v: 46 }], race: { kind: 'beast' } })
  const b = mergeParcel(a, { activities: [run, gym], advice: { date: '2026-12-25', text: 'Lehce' } })
  assert.deepEqual([b.activities.length, b.vo2.length, b.race.kind, b.who, b.advice.text], [2, 1, 'beast', 'Libor', 'Lehce'])
})

test('sauna není trénink a túra zapsaná jako běh je túra', () => {
  assert.equal(toSession({ id: 5, t: 'other', n: 'Sauna 3× 12 min', s: '2026-11-28 13:20:00', d: 3600 }), null)
  assert.equal(toSession({ id: 6, t: 'breathwork', n: 'Odpočinek', s: '2026-11-10 10:45:36', d: 367 }), null)
  assert.equal(toSession({ ...run, n: 'Ostravice Horská turistika' }).cardio.type, 'walk')
})

test('vložená data se nejdřív zkontrolují', () => {
  const ok = readParcel(JSON.stringify({ activities: [run, { id: 9, t: 'other', n: 'Sauna', s: '2026-12-20 12:00:00', d: 900 }], advice: { date: '2026-12-25', text: 'Dnes lehce' } }))
  assert.equal(ok.parcel.activities.length, 1)
  assert.equal(ok.skipped, 1)
  assert.match(readParcel('{activities:').error, /JSON/)
  assert.match(readParcel('{}').error, /nic není/)
  assert.match(readParcel('{"activities":[{"id":1,"s":"včera"}]}').error, /začátek/)
  assert.match(readParcel('{"zones":{"z":[1,2],"max":190}}').error, /pět/)
})

test('odpověď přímo z Garminu má stejný tvar jako zásilka, nic se nezdvojí', () => {
  const raw = {
    activities: [
      { activityId: 1, activityName: 'Havířov Běh', startTimeLocal: '2026-12-20 09:38:38', activityType: { typeKey: 'running' }, distance: 6014.31, duration: 1766.2, averageHR: 160, maxHR: 181, elevationGain: 40, calories: 472 },
      { activityId: 2, activityName: 'Silový trénink', startTimeLocal: '2026-12-21T16:17:04.0', activityType: { typeKey: 'strength_training' }, distance: 0, duration: 2800.9, averageHR: 107, maxHR: 135 },
      { activityId: null }, null,
    ],
    zones: [{ sport: 'DEFAULT', zone1Floor: 1, zone2Floor: 2, zone3Floor: 3, zone4Floor: 4, zone5Floor: 5, maxHeartRateUsed: 9 }, { sport: 'RUNNING', zone1Floor: 110, zone2Floor: 127, zone3Floor: 145, zone4Floor: 156, zone5Floor: 166, maxHeartRateUsed: 193 }],
    vo2: [{ generic: { calendarDate: '2026-12-20', vo2MaxPreciseValue: 46.6, vo2MaxValue: 47 }, cycling: null }, { generic: null, cycling: { calendarDate: '2026-12-20', vo2MaxValue: 50 } }],
    hrv: { hrvSummaries: [{ calendarDate: '2026-12-24', weeklyAvg: 52, lastNightAvg: 41, status: 'BALANCED' }] },
  }
  const d = fromConnect(raw)
  assert.equal(d.activities.length, 2)
  assert.deepEqual(d.zones, { z: [110, 127, 145, 156, 166], max: 193 })
  assert.deepEqual(d.vo2, [{ date: '2026-12-20', v: 46.6 }])
  const first = mergeActivities([], [{ id: 1, t: 'running', n: 'Havířov Běh', s: '2026-12-20 09:38:38', d: 1766, m: 6014, hr: 160, max: 181, up: 40 }])
  const again = mergeActivities(first.sessions, d.activities)
  assert.deepEqual([again.added, again.sessions.length], [1, 2])
  assert.deepEqual(fromConnect({ activities: null, zones: null, vo2: null, hrv: null }), { from: 'garmin', activities: [], vo2: [], hrv: [] })
})

test('noční HRV zastaví přidávání jen při výrazném propadu', () => {
  const at = (night, week, status = 'BALANCED') => hrvAdvice([{ date: '2026-12-24', night, week, status }], '2026-12-24')?.level
  assert.equal(at(41, 52), 'easy')
  assert.equal(at(42, 52), undefined)
  assert.equal(at(60, 52), undefined)
  assert.equal(at(38, 40, 'LOW'), 'easy')
  assert.equal(at(undefined, 52), undefined)
  assert.equal(hrvAdvice([{ date: '2026-12-23', night: 30, week: 52 }], '2026-12-24'), null)
  assert.equal(hrvAdvice(undefined, '2026-12-24'), null)
})
