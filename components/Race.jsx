'use client'
import { useMemo, useState } from 'react'
import { PHASES, RACES, raceTotal, raceWeek, raceWeeks, TESTS, zoneHints } from '@/lib/race.js'
import { addDays, dayKey, diffDays, fmtDate, fmtDateYear, relativeDay, weekStart } from '@/lib/dates.js'
import { num, plural } from '@/lib/format.js'
import { addTest, deleteTest, saveProfile, setPlan, useStore } from '@/lib/store.js'
import { racePlan } from '@/lib/race.js'
import { go, Icon, NumInput, Seg, Sheet, toast } from './ui.jsx'

export const daysTo = (n) => (n > 1 ? `za ${n} ${plural(n, 'den', 'dny', 'dní')}` : n === 1 ? 'zítra' : n === 0 ? 'dnes' : 'už proběhl')

// Vysvětlivky k zónám v popisu běhu
export function Zones({ text }) {
  const s = useStore()
  const hints = zoneHints(text, s.profile.hr)
  if (!hints.length) return null
  return <ul className="zones">{hints.map((h) => <li key={h.n}><b>Z{h.n}</b>{h.text}</li>)}</ul>
}

// Zátěž po týdnech: výška sloupce = plánované minuty, stejný motiv jako v logu
export function RaceStrip({ plan, no }) {
  const s = useStore()
  const weeks = useMemo(() => raceWeeks(plan, s.settings.rest), [plan, s.settings.rest])
  const now = raceWeek(plan.race, dayKey())?.no || 0
  const top = Math.max(...weeks.map((w) => w.min))
  const groups = weeks.reduce((g, w) => { const l = g.at(-1); if (l?.phase === w.phase) l.n++; else g.push({ phase: w.phase, n: 1 }); return g }, [])
  return (
    <div className="race-strip" role="img" aria-label={`Příprava má ${weeks.length} týdnů, teď běží ${now}. týden`}>
      <div className="bars">{weeks.map((w) => <i key={w.no} className={`${w.no < now ? 'past' : w.no === now ? 'now' : ''} ${w.no === no ? 'sel' : ''} ${w.phase === 'race' ? 'goal' : ''}`} style={{ height: `${w.phase === 'race' ? 100 : Math.max(14, (w.min / top) * 100)}%` }} />)}</div>
      <div className="names">{groups.map((g) => <span key={g.phase} style={{ flexGrow: g.n }} className={weeks[(no || 1) - 1]?.phase === g.phase ? 'on' : ''}>{g.n >= 5 || g.n * 34 >= weeks.length * 5 ? PHASES[g.phase].short : ''}</span>)}</div>
    </div>
  )
}

export function RaceLine({ plan, today }) {
  const w = plan.week
  const left = diffDays(today, plan.race.date)
  return (
    <button className="race-line" onClick={() => go('plan')}>
      <span className="left num">{Math.max(0, left)}</span>
      <span className="grow"><b>{plan.race.name} {daysTo(left)}</b><small>{w ? `${PHASES[w.phase].name}, ${w.no}. týden z ${w.total}` : fmtDateYear(plan.race.date)}</small></span>
      <Icon name="right" size={18} />
    </button>
  )
}

export function RaceSetup({ onDone, init }) {
  const s = useStore()
  const today = dayKey()
  // Závody bývají o víkendu, nabídne se sobota asi za půl roku
  const [f, setF] = useState(init || { kind: 'beast', date: addDays(weekStart(addDays(today, 7 * 25)), 5) })
  const weeks = f.date > today ? raceTotal({ start: today, date: f.date }) : 0
  const save = () => {
    if (init) setPlan({ ...s.plan, race: { ...s.plan.race, kind: f.kind, date: f.date, name: RACES[f.kind].name }, name: s.plan.name === s.plan.race.name ? RACES[f.kind].name : s.plan.name })
    else setPlan(racePlan({ kind: f.kind, date: f.date, start: today }, s.profile.level))
    onDone()
  }
  return (
    <>
      <div className="field"><span>Závod</span><Seg label="Závod" value={f.kind} options={Object.entries(RACES).map(([k, r]) => [k, `${r.name.replace('Spartan ', '')} ${r.km} km`])} onChange={(kind) => setF({ ...f, kind })} /></div>
      <label className="field"><span>Den závodu</span><input className="input" type="date" min={addDays(today, 7)} value={f.date} onChange={(e) => e.target.value && setF({ ...f, date: e.target.value })} /></label>
      <p className="note" style={{ marginTop: 16 }}>{weeks < 2 ? 'Závod musí být aspoň za týden.' : `${init ? '' : `Příprava na ${weeks} ${plural(weeks, 'týden', 'týdny', 'týdnů')}. `}Tři posilovny a tři běhy týdně, čtvrtek volno. Běhy i zátěž se mění podle toho, jak daleko závod je.`}</p>
      <button className="btn primary wide" style={{ marginTop: 18 }} disabled={weeks < 2} onClick={save}>{init ? 'Uložit' : 'Začít přípravu'}</button>
    </>
  )
}

export function Tests({ highlight }) {
  const s = useStore()
  const [open, setOpen] = useState(null)
  const [v, setV] = useState(null)
  const live = s.tests.filter((t) => !t.deleted).sort((a, b) => a.date.localeCompare(b.date))
  const t = TESTS.find((x) => x.id === open)
  const history = open ? live.filter((x) => x.test === open).reverse() : []
  return (
    <section className="block">
      <h2>Testy</h2>
      <p className="muted small">{highlight ? 'Tenhle týden je odlehčený, ideální čas je změřit.' : 'Změř se na konci každé fáze, uvidíš, jestli jdeš správným směrem.'}</p>
      <ul className="list" style={{ marginTop: 6 }}>
        {TESTS.map((x) => {
          const mine = live.filter((y) => y.test === x.id)
          const last = mine.at(-1)
          const first = mine[0]
          const diff = last && first !== last ? last.v - first.v : 0
          return (
            <li key={x.id}><button className="row" onClick={() => { setOpen(x.id); setV(null) }}>
              <span className="grow"><b>{x.name}</b><small>{last ? `${relativeDay(last.date)}${diff ? `, ${diff > 0 ? '+' : '−'}${num(Math.abs(diff))} od prvního` : ''}` : x.how}{x.goal && last ? `, cíl ${x.goal}` : ''}</small></span>
              {last ? <b className={`end ${x.goal && last.v >= x.goal ? 'met' : ''}`}>{num(last.v)} {x.unit}</b> : <span className="end link">Zapsat</span>}
            </button></li>
          )
        })}
      </ul>
      <Sheet open={!!t} onClose={() => setOpen(null)} title={t?.name}>
        {t && (
          <>
            <p className="muted">{t.how}.{t.goal ? ` Cíl na závod: ${t.goal} ${t.unit}.` : ''}</p>
            <label className="field"><span>Dnešní výsledek</span><span className="input-unit"><NumInput value={v} onChange={setV} decimals={!!t.dec} max={9999} /><i>{t.unit}</i></span></label>
            <button className="btn primary wide" style={{ marginTop: 16 }} disabled={!v} onClick={() => { addTest(t.id, dayKey(), v); setOpen(null); toast('Uloženo', { icon: 'check' }) }}>Uložit</button>
            {history.length > 0 && <ul className="list" style={{ marginTop: 18 }}>{history.map((h) => <li key={h.id} className="row" style={{ minHeight: 50 }}><span className="grow">{num(h.v)} {t.unit}</span><span className="muted small">{fmtDateYear(h.date)}</span><button className="icon-btn" aria-label={`Smazat výsledek ${fmtDate(h.date)}`} onClick={() => deleteTest(h.id)}><Icon name="trash" size={19} /></button></li>)}</ul>}
          </>
        )}
      </Sheet>
    </section>
  )
}

export function MaxHr() {
  const s = useStore()
  const hr = s.profile.hr
  const own = !hr || hr.own
  return (
    <div className="field">
      <label htmlFor="maxhr">Maximální tep <small>nepovinné</small></label>
      <span className="input-unit"><NumInput id="maxhr" value={hr?.max ?? null} max={230} decimals={false} placeholder="třeba 185" onChange={(max) => saveProfile({ hr: max && max >= 120 ? { max, own: true, z: [0.5, 0.6, 0.7, 0.8, 0.9].map((k) => Math.round(max * k)) } : null })} /><i>tepů</i></span>
      <small>{hr ? `Lehký běh (Z2) je u tebe ${hr.z[1]}–${hr.z[2] - 1} tepů.${own ? '' : ' Zóny jsou z Garminu.'}` : 'Podle něj ti u běhů ukážeme, jaký tep držet.'}</small>
    </div>
  )
}
