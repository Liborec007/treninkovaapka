import test from 'node:test'
import assert from 'node:assert/strict'
import { gzipSync, strToU8, zipSync } from 'fflate'
import { appleReader, parseFit, parseGpx, parseSamsung, parseTcx, readWatchFiles } from '../lib/watchfile.js'
import { mergeActivities, toSession } from '../lib/garmin.js'

process.env.TZ = 'Europe/Prague'

// Soubor vyrobený oficiální knihovnou Garmin FIT SDK: běh v terénu a posilovna
const FIT = Uint8Array.from(Buffer.from('DgLnUocCAAAuRklUBlRAAAAAAAUAAQIBAoQCAoQEBIYDBIwABBcAAQAOSIpF0gQAAEEAAAwAAwABAgEBAgMGBwEBA1RyYWlsAEIAABQABP0EhgMBAgUEhgIChAIOSIpFjAAAAACmDgJKSIpFoLBPAACsDgKGSIpFjGCfAACyDgLCSIpFoBDvAAC4DgL+SIpFjMA+AQC+DgI6SYpFoHCOAQDEDgJ2SYpFjCDeAQDKDgKySYpFoNAtAgDQDgLuSYpFjIB9AgDWDgIqSopFoDDNAgDcDgJmSopFjOAcAwDiDgKiSopFoJBsAwDoDgLeSopFjEC8AwDuDgIaS4pFoPALBAD0DgJWS4pFjKBbBAD6DgKSS4pFoFCrBAAADwLOS4pFjAD7BAAGDwIKTIpFoLBKBQAMDwJGTIpFjGCaBQASDwKCTIpFoBDqBQAYDwK+TIpFjMA5BgAeDwL6TIpFoHCJBgAkDwI2TYpFjCDZBgAqDwJyTYpFoNAoBwAwDwKuTYpFjIB4BwA2DwLqTYpFoDDIBwA8DwImTopFjOAXCABCDwJiTopFoJBnCABIDwKeTopFjEC3CABODwLaTopFoPAGCQBUD0MAABMABf0EhgIEhgcEhggEhgkEhgP0TopFDkiKRTjzGgA48xoAVi0JAEQAABIADP0EhgIEhgUBAgYBAgcEhggEhgkEhgsChBABAhEBAhYChG4LBwT0TopFDkiKRQEDNHkbADjzGgBXLQkA2AGgtSgATHlzw6EgaG9yYQBFAAASAAn9BIYCBIYFAQIGAQIHBIYIBIYLAoQQAQIRAQIFNmuKRZZbikUKFGi9KgBovSoARQFrh0YAACIABP0EhgAEhgEChAIBAgY2a4pF2K9FAAIAABQ8', 'base64'))
const file = (name, data) => new File([typeof data === 'string' ? strToU8(data) : data], name)

const GPX = `<?xml version="1.0"?><gpx version="1.1" creator="HUAWEI Health" xmlns:gpxtpx="x"><metadata><name>soubor</name></metadata><trk><name><![CDATA[Běh & kopec]]></name><type>running</type><trkseg>
${Array.from({ length: 31 }, (_, i) => `<trkpt lon="18.4" lat="${49.78 + i * 0.0015}"><ele>${250 + i * 2}</ele><time>2026-12-20T08:${String(10 + i).padStart(2, '0')}:00Z</time><extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>${140 + i}</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions></trkpt>`).join('')}
</trkseg></trk></gpx>`
const TCX = `<TrainingCenterDatabase><Activities><Activity Sport="Biking"><Id>2026-12-19T09:00:00Z</Id>
<Lap StartTime="2026-12-19T09:00:00Z"><TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>15000</DistanceMeters><Calories>300</Calories><AverageHeartRateBpm><Value>130</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>150</Value></MaximumHeartRateBpm><Track><Trackpoint><AltitudeMeters>200</AltitudeMeters></Trackpoint><Trackpoint><AltitudeMeters>260</AltitudeMeters></Trackpoint></Track></Lap>
<Lap StartTime="2026-12-19T09:30:00Z"><TotalTimeSeconds>600</TotalTimeSeconds><DistanceMeters>5000</DistanceMeters><Calories>100</Calories><AverageHeartRateBpm><Value>150</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>171</Value></MaximumHeartRateBpm></Lap></Activity></Activities></TrainingCenterDatabase>`
const APPLE = `<?xml version="1.0"?><!DOCTYPE HealthData [ ]><HealthData locale="cs_CZ">
<Record type="HKQuantityTypeIdentifierHeartRate" value="80" startDate="2026-12-20 07:00:00 +0100"/>
<Record type="HKQuantityTypeIdentifierVO2Max" sourceName="Apple Watch" unit="mL/min·kg" startDate="2026-12-20 10:10:00 +0100" endDate="2026-12-20 10:10:00 +0100" value="46.21"/>
<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="29.44" durationUnit="min" sourceName="Apple Watch – Libor" startDate="2026-12-20 09:38:38 +0100" endDate="2026-12-20 10:08:04 +0100"><MetadataEntry key="HKElevationAscended" value="4000 cm"/><WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" sum="472" unit="kcal"/><WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="6.0143" unit="km"/><WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="159.6" minimum="98" maximum="181" unit="count/min"/></Workout>
<Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="46.7" durationUnit="min" totalEnergyBurned="1360" totalEnergyBurnedUnit="kJ" startDate="2026-12-21 16:17:04 +0100" endDate="2026-12-21 17:03:46 +0100"/>
<Workout workoutActivityType="HKWorkoutActivityTypeMindAndBody" duration="10" durationUnit="min" startDate="2026-12-21 21:00:00 +0100" endDate="2026-12-21 21:10:00 +0100"/>
</HealthData>`
const SAMSUNG = `com.samsung.shealth.exercise,6310001,8
com.samsung.health.exercise.duration,com.samsung.health.exercise.exercise_type,title,com.samsung.health.exercise.mean_heart_rate,com.samsung.health.exercise.max_heart_rate,com.samsung.health.exercise.start_time,com.samsung.health.exercise.distance,com.samsung.health.exercise.time_offset,com.samsung.health.exercise.calorie
1766200,1002,"Běh, ranní",160.0,181.0,2026-12-20 08:38:38.000,6014.3,UTC+0100,472.4
2801000,15002,,107.0,135.0,2026-12-21 15:17:04.000,,UTC+0100,325
30000,1001,,,,2026-12-21 18:00:00.000,20,UTC+0100,2`

test('FIT od Garminu, Suunta a dalších', () => {
  const [run, gym] = parseFit(FIT)
  assert.deepEqual({ ...run, id: 0 }, { id: 0, src: 'hodinky', s: '2026-12-20 09:38:38', t: 'trail_running', n: 'Lysá hora', d: 1766, m: 6014, hr: 160, max: 181, up: 40, kcal: 472 })
  assert.equal(gym.t, 'strength_training')
  assert.equal(gym.m, undefined)
  assert.equal(toSession(gym).kind, 'strength')
})

test('GPX spočítá vzdálenost, tep i převýšení', () => {
  const [a] = parseGpx(GPX)
  assert.equal(a.n, 'Běh & kopec')
  assert.equal(a.d, 1800)
  assert.ok(Math.abs(a.m - 5004) < 15, String(a.m))
  assert.equal(a.hr, 155)
  assert.equal(a.max, 170)
  assert.ok(a.up >= 56 && a.up <= 60, String(a.up))
  assert.equal(a.s, '2026-12-20 09:10:00')
})

test('TCX sečte kola', () => {
  const [a] = parseTcx(TCX)
  assert.deepEqual({ ...a, id: 0 }, { id: 0, src: 'hodinky', s: '2026-12-19 10:00:00', t: 'cycling', n: '', d: 2400, m: 20000, kcal: 400, hr: 135, max: 171, up: 60 })
})

test('Apple Zdraví po kouscích dá totéž co najednou', () => {
  const whole = appleReader(); whole.push(APPLE)
  const bits = appleReader(); for (let i = 0; i < APPLE.length; i += 37) bits.push(APPLE.slice(i, i + 37))
  assert.deepEqual(bits.done(), whole.done())
  const { activities, vo2 } = whole.done()
  assert.equal(activities.length, 3)
  assert.deepEqual({ ...activities[0], id: 0 }, { id: 0, src: 'hodinky', s: '2026-12-20 09:38:38', t: 'running', n: '', d: 1766, m: 6014, hr: 160, max: 181, up: 40, kcal: 472 })
  assert.equal(activities[1].kcal, 325)
  assert.equal(toSession(activities[1]).kind, 'strength')
  assert.equal(toSession(activities[2]), null, 'meditace není trénink')
  assert.deepEqual(vo2, [{ date: '2026-12-20', v: 46.2 }])
})

test('Samsung Health', () => {
  const list = parseSamsung(SAMSUNG)
  assert.equal(list.length, 2)
  assert.deepEqual({ ...list[0], id: 0 }, { id: 0, src: 'hodinky', s: '2026-12-20 09:38:38', t: 'running', n: 'Běh, ranní', d: 1766, m: 6014, hr: 160, max: 181, up: undefined, kcal: 472 })
  assert.equal(list[1].t, 'strength_training')
})

test('víc souborů najednou, ZIP i GZ, vadný soubor ostatní nezastaví', async () => {
  const zip = zipSync({ 'export/aktivita.fit': FIT, 'export/kolo.tcx.gz': gzipSync(strToU8(TCX)), 'export/obrazek.jpg': new Uint8Array(50), 'export/vadny.gpx': strToU8('<gpx') })
  const apple = zipSync({ 'apple_health_export/export.xml': strToU8(APPLE), 'apple_health_export/export_cda.xml': strToU8('<ClinicalDocument/>'), 'apple_health_export/workout-routes/route.gpx': strToU8(GPX) })
  const r = await readWatchFiles([file('vse.zip', zip), file('export.zip', apple), file('nesmysl.txt', 'ahoj')])
  assert.deepEqual(r.bad, ['nesmysl.txt'])
  assert.equal(r.activities.length, 5, 'běh z FIT a z Applu je tentýž')
  assert.equal(r.vo2.length, 1)
  const samsung = await readWatchFiles([file('com.samsung.shealth.exercise.20261224.csv', SAMSUNG)])
  assert.equal(samsung.activities.length, 2)
})

test('stejná aktivita z Garminu a z jiného zdroje se nezdvojí', () => {
  const garmin = { id: 1, t: 'running', n: 'Havířov Běh', s: '2026-12-20 09:38:38', d: 1766, m: 6014, hr: 160 }
  const first = mergeActivities([], [garmin])
  const again = mergeActivities(first.sessions, [...parseFit(FIT), ...parseSamsung(SAMSUNG)])
  assert.equal(first.added, 1)
  assert.equal(again.sessions.length, 3, 'běh jen jednou, k tomu dvě posilovny')
  const without = again.sessions.map((s) => (s.id === 'g1' ? { id: s.id, start: s.start, date: s.date, deleted: true, updatedAt: 1 } : s))
  assert.equal(mergeActivities(without, parseSamsung(SAMSUNG)).added, 0, 'smazaný běh se nevrátí')
})
