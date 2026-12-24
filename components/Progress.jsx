'use client'
import { useMemo, useState } from 'react'
import { exerciseMap } from '@/lib/exercises.js'
import { exerciseHistory, gainStats, liveSessions, personalRecords, sessionSets, sessionVolume, weekSummary } from '@/lib/engine.js'
import { CARDIO } from '@/lib/cardio.js'
import { addDays, fmtDate, fmtDateYear, fmtMinutes, fmtMonth, relativeDay } from '@/lib/dates.js'
import { count, num, plural, setText, tons } from '@/lib/format.js'
import { addWeight, deleteWeight, useStore } from '@/lib/store.js'
import { go, Icon, LineChart, ColumnChart, NumInput, Seg, Sheet, useToday } from './ui.jsx'
import { ExerciseChart, ExerciseInfo } from './exercises.jsx'
import { cardioDetail } from './cardio.jsx'

function Weeks({ sessions, map, today }) {
  const [picked, setMetric] = useState(null)
  const weeks = useMemo(() => Array.from({ length: 10 }, (_, i) => weekSummary(sessions, map, addDays(today, -7 * (9 - i)))), [sessions, map, today])
  // Kdo má tréninky hlavně z hodinek, nemá zapsané váhy, objem by byl skoro prázdný
  const lifted = weeks.filter((w) => w.volume > 0).length
  const metric = picked || (lifted && lifted * 2 >= weeks.filter((w) => w.sec > 0).length ? 'volume' : 'sec')
  const m = { volume: [(w) => w.volume, tons], sec: [(w) => Math.round(w.sec / 60), fmtMinutes], km: [(w) => Math.round(w.km * 10) / 10, (v) => `${num(v, 1)} km`] }
  const options = [...(lifted ? [['volume', 'Objem']] : []), ['sec', 'Čas'], ...(weeks.some((w) => w.km > 0) ? [['km', 'Kilometry']] : [])]
  return (
    <section className="block">
      <h2>Posledních 10 týdnů</h2>
      {options.length > 1 && <Seg label="Co ukázat" value={metric} onChange={setMetric} options={options} />}
      <div style={{ marginTop: 16 }}>
        <ColumnChart title="Vývoj po týdnech" format={m[metric][1]} bars={weeks.map((w) => ({ y: m[metric][0](w), label: fmtDate(w.start), sub: `Týden od ${fmtDate(w.start)}` }))} />
      </div>
    </section>
  )
}

function Body({ s, today }) {
  const [open, setOpen] = useState(false)
  const list = s.weights.filter((w) => !w.deleted).sort((a, b) => a.date.localeCompare(b.date))
  const [kg, setKg] = useState(null)
  const [date, setDate] = useState(today)
  return (
    <section className="block">
      <div className="block-h"><h2>Tělesná váha</h2><button className="link" onClick={() => { setKg(list.at(-1)?.kg ?? null); setDate(today); setOpen(true) }}>Zapsat</button></div>
      {list.length > 1 ? <LineChart title="Tělesná váha" unit="kg" height={160} mark="last" points={list.map((w) => ({ x: new Date(w.date).getTime(), y: w.kg, label: fmtDateYear(w.date) }))} />
        : <p className="muted">{list.length ? `${num(list[0].kg)} kg, ${relativeDay(list[0].date)}. Od druhého zápisu tu bude graf.` : 'Nepovinné. Hodí se, když chceš sledovat, jak se váha vyvíjí.'}</p>}
      <Sheet open={open} onClose={() => setOpen(false)} title="Tělesná váha">
        <div className="two">
          <label className="field"><span>Váha</span><span className="input-unit"><NumInput value={kg} onChange={setKg} max={400} /><i>kg</i></span></label>
          <label className="field"><span>Den</span><input className="input" type="date" max={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></label>
        </div>
        <button className="btn primary wide" style={{ marginTop: 16 }} disabled={!kg || kg < 20} onClick={() => { addWeight(date, kg); setOpen(false) }}>Uložit</button>
        {list.length > 0 && <ul className="list" style={{ marginTop: 18 }}>{list.slice(-8).reverse().map((w) => <li key={w.id} className="row" style={{ minHeight: 50 }}><span className="grow">{num(w.kg)} kg</span><span className="muted small">{fmtDateYear(w.date)}</span><button className="icon-btn" aria-label={`Smazat zápis ${fmtDate(w.date)}`} onClick={() => deleteWeight(w.id)}><Icon name="trash" size={19} /></button></li>)}</ul>}
      </Sheet>
    </section>
  )
}

// VO2max z hodinek a cíl na závod
function Vo2({ list }) {
  if (!list.length) return null
  const last = list.at(-1)
  const diff = last.v - list[0].v
  return (
    <section className="block">
      <div className="block-h"><h2>VO2max</h2><span className="muted small">{fmtDateYear(last.date)}</span></div>
      <div className="stats" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 14 }}>
        <div className="stat"><b>{num(last.v, 1)}</b><span>podle hodinek</span></div>
        {list.length > 1 && <div className="stat"><b>{diff >= 0 ? '+' : '−'}{num(Math.abs(diff), 1)}</b><span>od {fmtDateYear(list[0].date)}</span></div>}
      </div>
      {list.length > 1 && <LineChart title="VO2max" height={160} mark="last" points={list.map((x) => ({ x: new Date(x.date).getTime(), y: x.v, label: fmtDateYear(x.date) }))} />}
    </section>
  )
}

export function SessionRow({ x, map }) {
  const strength = x.kind === 'strength'
  const v = strength ? sessionVolume(x, map) : 0
  return (
    <button className="row" onClick={() => go(`zaznam/${x.id}`)}>
      <span className={`badge-icon ${strength ? 'ok' : 'blue'}`}><Icon name={strength ? 'dumbbell' : CARDIO[x.cardio.type]?.icon || 'run'} /></span>
      <span className="grow"><b>{x.name}</b><small>{strength ? [x.dur ? fmtMinutes(x.dur / 60) : null, sessionSets(x) ? count(sessionSets(x), 'série', 'série', 'sérií') : null, v ? tons(v) : null, !v && x.hr ? `tep ${x.hr}` : null].filter(Boolean).join(', ') : cardioDetail(x.cardio)}</small></span>
      <span className="end muted small">{relativeDay(x.date)}</span>
    </button>
  )
}

export default function Progress({ path }) {
  const s = useStore()
  const today = useToday()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const sessions = useMemo(() => liveSessions(s.sessions), [s.sessions])
  const prs = useMemo(() => personalRecords(sessions, map), [sessions, map])
  const gains = useMemo(() => gainStats(sessions, map, today), [sessions, map, today])
  const [info, setInfo] = useState(null)
  const [all, setAll] = useState(false)
  const [more, setMore] = useState(!s.settings.simple)
  const [shown, setShown] = useState(12)
  const chosen = prs.find((r) => r.ex.id === path[0]) || prs[0]
  const hist = useMemo(() => (chosen ? exerciseHistory(sessions, chosen.ex.id) : []), [chosen, sessions])

  if (!sessions.length) {
    return (
      <main className="screen">
        <header><h1>Pokrok</h1></header>
        <div className="empty"><b>Zatím je tu prázdno</b>Po prvním tréninku tu uvidíš rekordy, grafy a historii. Starší tréninky jde nahrát z Excelu.
          <br /><button className="btn" onClick={() => go('profil')}>Nahrát z Excelu</button></div>
        <Body s={s} today={today} />
      </main>
    )
  }

  const minutes = sessions.reduce((a, x) => a + (x.dur || 0), 0) / 60
  const volume = sessions.reduce((a, x) => a + sessionVolume(x, map), 0)
  const km = sessions.reduce((a, x) => a + (x.cardio?.km || 0), 0)
  const history = [...sessions].reverse()
  const months = history.slice(0, shown).reduce((m, x) => { const k = fmtMonth(x.date); (m[k] ||= []).push(x); return m }, {})

  return (
    <main className="screen wide">
      <header><h1>Pokrok</h1></header>
      <div className="stats">
        <div className="stat"><b>{num(sessions.length)}</b><span>{plural(sessions.length, 'trénink', 'tréninky', 'tréninků')} celkem</span></div>
        <div className="stat"><b>{minutes < 100 ? fmtMinutes(minutes) : `${num(minutes / 60, minutes < 600 ? 1 : 0)} h`}</b><span>odcvičeno</span></div>
        {volume > 0 || !km ? <div className="stat"><b>{volume < 1e5 ? tons(volume) : `${num(volume / 1000, 0)} t`}</b><span>zvednuto</span></div>
          : <div className="stat"><b>{num(km, 0)} km</b><span>v nohách</span></div>}
      </div>
      <div className="cols">
        <div>
          {chosen && (
            <section className="block">
              <div className="block-h"><h2>{chosen.ex.n}</h2><button className="link" onClick={() => setInfo(chosen.ex.id)}>Detail</button></div>
              <div className="chips scroll" style={{ margin: '12px -18px 14px', padding: '0 18px 4px' }}>
                {prs.slice(0, 12).map((r) => <button key={r.ex.id} className="chip" aria-pressed={r.ex.id === chosen.ex.id} onClick={() => location.replace(`#/pokrok/${r.ex.id}`)}>{r.ex.n}</button>)}
              </div>
              <ExerciseChart ex={chosen.ex} hist={hist} />
            </section>
          )}
          {more ? (
            <>
              <Weeks sessions={sessions} map={map} today={today} />
              <Vo2 list={s.vo2.filter((x) => !x.deleted)} />
              <Body s={s} today={today} />
            </>
          ) : <button className="btn wide" style={{ marginTop: 22 }} onClick={() => setMore(true)}>Další grafy a tělesná váha</button>}
        </div>
        <div>
          {more && gains.heaviest && (
            <section className="block">
              <h2>Nárůst vah</h2>
              {gains.perMonth !== null ? (
                <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  <div className="stat"><b>{gains.perMonth >= 0 ? '+' : '−'}{num(Math.abs(gains.perMonth), 1)} kg</b><span>za měsíc, průměr všech cviků</span></div>
                  <div className="stat"><b>{gains.lastMonth === null ? '–' : `${gains.lastMonth >= 0 ? '+' : '−'}${num(Math.abs(gains.lastMonth), 1)} kg`}</b><span>za posledních 30 dní</span></div>
                </div>
              ) : <p className="muted">Průměrný nárůst spočítáme, až budeš mít aspoň dva tréninky stejného cviku s odstupem dvou týdnů.</p>}
              <ul className="list" style={{ marginTop: 12 }}>
                {gains.top.map((g) => <li key={g.ex.id} className="row"><span className="badge-icon ok"><Icon name="arrowUp" /></span><span className="grow"><b>{g.ex.n}</b><small>{num(g.from)} → {num(g.to)} kg, rekord {fmtDateYear(g.date)}</small></span><b className="end">+{num(g.gain)} kg</b></li>)}
                <li className="row"><span className="badge-icon"><Icon name="trophy" /></span><span className="grow"><b>Nejtěžší zdvih</b><small>{gains.heaviest.ex.n}, {fmtDateYear(gains.heaviest.date)}</small></span><b className="end">{num(gains.heaviest.kg)} kg</b></li>
              </ul>
            </section>
          )}
          {prs.length > 0 && (
            <section className="block">
              <h2>Osobní rekordy</h2>
              <ul className="list">
                {(all ? prs : prs.slice(0, 6)).map((r) => (
                  <li key={r.ex.id}><button className="row" onClick={() => setInfo(r.ex.id)}>
                    <span className="grow"><b>{r.ex.n}</b><small>{r.count > 1 ? `první trénink ${setText(r.ex, r.first)}` : 'první záznam'}, rekord {relativeDay(r.date)}</small></span>
                    <span className="end"><b>{setText(r.ex, r.best)}</b>{r.pct > 0 && <small style={{ color: 'var(--acc-t)', fontWeight: 650 }}>+{r.pct} %</small>}</span>
                  </button></li>
                ))}
              </ul>
              {prs.length > 6 && <button className="link" style={{ marginTop: 2 }} onClick={() => setAll(!all)}>{all ? 'Ukázat méně' : `Ukázat všech ${prs.length}`}</button>}
            </section>
          )}
          <section className="block">
            <h2>Historie</h2>
            {Object.entries(months).map(([m, list]) => <div key={m} style={{ marginTop: 12 }}><h3 className="legend">{m}</h3><ul className="list">{list.map((x) => <li key={x.id}><SessionRow x={x} map={map} /></li>)}</ul></div>)}
            {history.length > shown && <button className="btn wide" style={{ marginTop: 8 }} onClick={() => setShown(shown + 20)}>Starší tréninky</button>}
          </section>
        </div>
      </div>
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
    </main>
  )
}
