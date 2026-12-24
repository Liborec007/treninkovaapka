// Apple Zdraví a Health Connect: sem posílají tréninky appky od Applu, Garminu, Samsungu, Xiaomi, Suunta a dalších. Jen čteme.
import { Capacitor } from '@capacitor/core'
import { Health } from '@capgo/capacitor-health'
import { localTime } from '../../lib/watchfile.js'

const ios = Capacitor.getPlatform() === 'ios'
const READ = ['workouts', 'heartRate', 'distance', 'calories', 'vo2Max', ios ? 'distanceCycling' : 'totalCalories']
const iso = (ms) => new Date(ms).toISOString()
const whole = (v) => (v > 0 ? Math.round(v) : undefined)

async function heart(w) {
  const { samples } = await Health.queryAggregated({ dataType: 'heartRate', startDate: w.startDate, endDate: w.endDate, bucket: 'day', aggregation: ['average', 'max'] }).catch(() => ({ samples: [] }))
  const avg = samples.map((s) => s.values?.average).filter((v) => v > 0)
  return avg.length ? { hr: whole(avg.reduce((a, b) => a + b, 0) / avg.length), max: whole(Math.max(...samples.map((s) => s.values?.max || 0))) } : {}
}

// Souhrn umí vynechat appku, která nemá v telefonu přednost. Vzdálenost se pak sečte z jejích záznamů.
async function metres(w) {
  if (w.totalDistance > 0) return whole(w.totalDistance)
  const { samples } = await Health.readSamples({ dataType: ios && /cycl|bik/i.test(w.workoutType) ? 'distanceCycling' : 'distance', startDate: w.startDate, endDate: w.endDate, limit: 5000 }).catch(() => ({ samples: [] }))
  return whole(samples.filter((s) => s.sourceId === w.sourceId).reduce((a, s) => a + s.value, 0))
}

// Bez údaje z hodinek dopočítá Health Connect klidový výdej, asi 1 kcal za minutu. To není energie z tréninku.
const energy = (w) => (w.totalEnergyBurned / (w.duration / 60) > 1.6 ? whole(w.totalEnergyBurned) : undefined)

export const health = {
  name: ios ? 'Apple Zdraví' : 'Health Connect',

  // 'ok', 'ne' = nepovoleno, 'chybi' = v telefonu není Health Connect
  async connect() {
    if (!(await Health.isAvailable()).available) return 'chybi'
    const r = await Health.requestAuthorization({ read: READ, requestHistoryAccess: !ios })
    // Apple z důvodu soukromí neřekne, jestli člověk čtení povolil
    return ios || r.readAuthorized.includes('workouts') ? 'ok' : 'ne'
  },

  async read(since) {
    const list = []
    let anchor
    do {
      const page = await Health.queryWorkouts({ startDate: iso(since), endDate: iso(Date.now()), limit: 100, ascending: true, ...(anchor ? { anchor } : {}) })
      list.push(...page.workouts)
      anchor = page.workouts.length ? page.anchor : null
    } while (anchor && list.length < 1000)
    const activities = []
    for (const w of list) {
      const start = Date.parse(w.startDate)
      activities.push({ id: `f${Math.round(start / 1000)}`, src: 'hodinky', t: w.workoutType, n: '', s: localTime(start), d: Math.round(w.duration), m: await metres(w), kcal: energy(w), ...(await heart(w)) })
    }
    const { samples } = await Health.readSamples({ dataType: 'vo2Max', startDate: iso(since), endDate: iso(Date.now()), limit: 200, ascending: true }).catch(() => ({ samples: [] }))
    return { activities, vo2: samples.map((s) => ({ date: localTime(Date.parse(s.startDate)).slice(0, 10), v: Math.round(s.value * 10) / 10 })) }
  },
}
