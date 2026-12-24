// Garmin Connect Personal API: člověk si v Garminu vytvoří osobní klíč a appka s ním čte jen jeho data.
// Popis: developer.garmin.com/gc-developer-program/personal. Klíč ani data se tu neukládají a nikam nevypisují.
import { addDays } from '../dates.js'
import { fromConnect } from '../garmin.js'

const BASE = process.env.GARMIN_API || 'https://personal.connectapi.garmin.com'
const TOKEN = '/personalapitoken-service/personal-api/personal-api-key/token'
const PAGE = 100

// kind: key (klíč neplatí), limit (moc dotazů), garmin (cokoli jiného)
export class GarminError extends Error {
  constructor(kind, status, path = '') {
    super(`${kind} ${status} ${path.split('?')[0]}`)
    this.kind = kind
  }
}

async function ask(path, headers, method = 'GET') {
  let res
  try {
    res = await fetch(BASE + path, { method, headers, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(20e3) })
  } catch (e) {
    throw new GarminError('garmin', e.name, path)
  }
  if (res.ok) return res
  // U výměny klíče za přístup znamená každé odmítnutí špatný klíč (i 400 a 403)
  const refused = res.status === 401 || (path === TOKEN && res.status >= 400 && res.status < 500)
  throw new GarminError(res.status === 429 ? 'limit' : refused ? 'key' : 'garmin', res.status, path)
}

// Z klíče je přístup na 24 hodin, appka si ho drží, ať klíč neposílá pokaždé
export async function tokenFor(key) {
  const token = (await (await ask(TOKEN, { accept: '*/*', authorization: `ApiKey ${key}` }, 'POST')).text()).trim().replace(/^"|"$/g, '')
  try {
    return { token, exp: JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).exp * 1000 }
  } catch {
    throw new GarminError('garmin', 'token', TOKEN)
  }
}

// Dosáhne server na Garmin? Dotaz bez klíče má odmítnout samo rozhraní (400 nebo 401), cokoli jiného je potíž po cestě.
export const reachable = () =>
  fetch(BASE + TOKEN, { method: 'POST', headers: { accept: '*/*' }, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(15e3) }).then(async (r) => ({ garmin: r.status, text: (await r.text()).slice(0, 160) }), (e) => ({ garmin: e.name }))

export async function readGarmin(token, { since, today, full }) {
  const headers = { accept: 'application/json', authorization: `Bearer ${token}` }
  const get = async (path) => { const res = await ask(path, headers); return res.status === 204 ? null : res.json() }
  // Bez zón, VO2max a HRV se appka obejde, bez aktivit ne
  const extra = (on, path) => (on ? get(path).catch((e) => { console.error('garmin:', e.message); return null }) : null)

  const activities = []
  for (let start = 0; start < 5 * PAGE; start += PAGE) {
    const list = await get(`/activitylist-service/activities/search/activities?start=${start}&limit=${PAGE}&startDate=${since}&endDate=${today}`)
    if (!Array.isArray(list)) break
    activities.push(...list)
    if (list.length < PAGE) break
  }
  const [zones, vo2, hrv] = await Promise.all([
    extra(full, '/biometric-service/heartRateZones/v2'),
    extra(full, `/metrics-service/metrics/maxmet/daily/${since}/${today}`),
    extra(true, `/hrv-service/hrv/daily/${addDays(today, -6)}/${today}`),
  ])
  return fromConnect({ activities, zones, vo2, hrv })
}
