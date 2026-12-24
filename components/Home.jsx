'use client'
import { useMemo } from 'react'
import { exerciseMap } from '@/lib/exercises.js'
import { advise, coachTips, dayMinutes, liveSessions, personalRecords, exerciseHistory, weekStreak, weekSummary, weeklyGoals, sessionVolume } from '@/lib/engine.js'
import { RECOVERY } from '@/lib/cardio.js'
import { strain } from '@/lib/load.js'
import { DAYS, dow, fmtDateLong, fmtMinutes } from '@/lib/dates.js'
import { count, num, setText, tons } from '@/lib/format.js'
import { dismiss, usePlan, useStore } from '@/lib/store.js'
import { go, Icon, Logo, Ramp, useToday } from './ui.jsx'
import { begin } from './Start.jsx'
import { cardioDetail } from './cardio.jsx'
import { CoachReview } from './Summary.jsx'
import { InstallCard } from './Install.jsx'
import { ConnectCard } from './Watches.jsx'
import { RaceLine, Zones } from './Race.jsx'

const TIP_ICON = { up: ['arrowUp', 'up'], variant: ['arrowUp', 'up'], down: ['arrowDown', 'bad'], back: ['arrowDown', ''], good: ['check', 'ok'], rest: ['moon', 'blue'], muscle: ['info', ''] }

function Today({ s, map, today, onCardio, onStart }) {
  const i = dow(today)
  const day = s.plan?.days[i]
  const done = liveSessions(s.sessions).filter((x) => x.date === today)
  const planned = day && day.kind !== 'rest'
  const finished = planned && done.some((x) => (day.kind === 'cardio' ? x.kind === 'cardio' : x.kind === 'strength'))
  // Dnešní trénink z plánu odcvičený už dřív
  const early = planned && liveSessions(s.sessions).find((x) => x.forDate === today && x.date < today)
  const when = fmtDateLong(today)

  if (early || (done.length && (finished || !planned))) {
    const x = finished || !planned ? done.at(-1) : early
    return (
      <section className="today">
        <div className="top">
          <div>
            <p className="when">{when}</p>
            <h2>{x.name}: hotovo</h2>
            {x === early && <p className="muted">Máš splněno předem, {fmtDateLong(x.date)}.</p>}
            <p className="muted">{x.kind === 'cardio' ? cardioDetail(x.cardio) : [x.dur ? fmtMinutes(x.dur / 60) : null, sessionVolume(x, map) ? tons(sessionVolume(x, map)) : null, x.hr ? `tep ${x.hr}` : null].filter(Boolean).join(', ')}</p>
          </div>
          <Ramp total={5} done={5} />
        </div>
        <button className="btn wide" onClick={() => go(`zaznam/${x.id}`)}>Podívat se na záznam</button>
      </section>
    )
  }
  if (!s.plan) {
    return (
      <section className="today">
        <div className="top"><div><p className="when">{when}</p><h2>Vyber si plán</h2><p className="muted">Hotový, vlastní, nebo od AI. Bez plánu jde trénovat taky.</p></div><Ramp total={5} /></div>
        <div className="btn-row"><button className="btn primary" onClick={() => go('plan')}>Vybrat plán</button><button className="btn" onClick={onStart}>Jen cvičit</button></div>
      </section>
    )
  }
  if (!planned) {
    return (
      <section className="today rest">
        <p className="when">{when}</p>
        <h2>Dnes je volno</h2>
        <p className="muted">Svaly rostou při odpočinku. Jestli se chceš hýbat, tak lehce:</p>
        <ul className="list" style={{ display: 'block', marginTop: 6 }}>
          {RECOVERY.slice(0, 3).map((r) => (
            <li key={r.type} style={{ display: 'block' }}><button className="row" onClick={() => onCardio({ type: r.type, min: r.min, name: r.name })}><span className="badge-icon"><Icon name={r.type} /></span><span className="grow"><b>{r.name}</b><small>{r.text}</small></span><Icon name="plus" style={{ marginTop: 0, color: 'var(--t3)' }} /></button></li>
          ))}
        </ul>
      </section>
    )
  }
  if (day.kind === 'cardio') {
    return (
      <section className="today">
        <p className="when">{when}</p>
        <h2>{day.name}</h2>
        <p className="muted">asi {day.cardio.min} min. {day.cardio.note}</p>
        <Zones text={day.cardio.note} />
        <button className="btn primary wide" onClick={() => onCardio({ ...day.cardio, name: day.name, plan: day.cardio.note, forDate: today })}>Zapsat po doběhnutí</button>
      </section>
    )
  }
  const st = strain(s, today)
  const ups = day.items.map((it) => ({ ex: map[it.ex], r: advise(map[it.ex] || {}, it, exerciseHistory(s.sessions, it.ex), { today, map, strain: st }) })).filter((x) => x.ex && x.r.dir === 'up' && x.r.kg > 0).slice(0, 2)
  return (
    <section className="today">
      <div className="top">
        <div>
          <p className="when">{when}</p>
          <h2>{day.name}</h2>
          <p className="muted">{count(day.items.length, 'cvik', 'cviky', 'cviků')}, {count(day.items.reduce((n, it) => n + it.sets, 0), 'série', 'série', 'sérií')}, asi {dayMinutes(day, s.settings.rest)} min</p>
        </div>
        <Ramp total={Math.min(8, Math.max(3, day.items.length))} done={8} />
      </div>
      {ups.length > 0 && <ul>{ups.map(({ ex, r }) => <li key={ex.id}><Icon name="arrowUp" size={19} /><span>{ex.n}: dnes {num(r.kg)} kg</span></li>)}</ul>}
      <button className="btn primary wide" onClick={() => begin(day, i, s.active, today)}>Začít trénink</button>
    </section>
  )
}

export function WeekStrip({ s, map, today, onDay }) {
  const w = weekSummary(s.sessions, map, today)
  const plan = s.plan?.days.map((d) => dayMinutes(d, s.settings.rest)) || Array(7).fill(0)
  const mins = w.days.map((d) => Math.max(d.sec / 60, d.sessions.length ? 12 : 0))
  const top = Math.max(60, ...plan, ...mins)
  return (
    <div className="week">
      {w.days.map((d, i) => (
        <button key={i} className={d.date === today ? 'now' : ''} onClick={() => onDay(i, d)} aria-label={`${DAYS[i]}: ${d.sessions.length ? `hotovo ${d.sessions.map((x) => x.name).join(', ')}` : plan[i] ? `v plánu ${s.plan.days[i].name}` : 'volno'}`}>
          <span className={`track ${plan[i] ? '' : 'none'}`} style={{ '--plan': `${Math.max(14, (plan[i] / top) * 100)}%` }}>
            {mins[i] > 0 && <i style={{ height: `${Math.max(14, (mins[i] / top) * 100)}%`, background: d.sessions.every((x) => x.kind === 'cardio') ? 'var(--blue)' : 'var(--r4)' }} />}
          </span>
          <b>{DAYS[i]}</b>
        </button>
      ))}
    </div>
  )
}

const Goal = ({ label, value, target, show }) => {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0
  return (
    <div className="goal">
      <div className="line"><span>{label}</span><span><b>{show(value)}</b> z {show(target)}</span></div>
      <div className={`meter ${pct >= 100 ? 'done' : ''}`} role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
    </div>
  )
}

export default function Home({ onCardio, onStart }) {
  const store = useStore()
  const today = useToday()
  const plan = usePlan(today)
  const s = useMemo(() => ({ ...store, plan }), [store, plan])
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const week = useMemo(() => weekSummary(s.sessions, map, today), [s.sessions, map, today])
  const goals = useMemo(() => weeklyGoals(s, map, today), [s, map, today])
  const streak = weekStreak(s.sessions, goals.workouts, today)
  const tips = useMemo(() => coachTips(s, map, today).slice(0, 4), [s, map, today])
  const prs = useMemo(() => personalRecords(s.sessions, map), [s.sessions, map])
  const hasData = prs.length > 0 || week.count > 0

  return (
    <main className="screen wide">
      <header>
        <Logo />
        {streak > 0 && <span className="streak" title="Týdny v řadě se splněným počtem tréninků"><Icon name="flame" size={18} />{count(streak, 'týden', 'týdny', 'týdnů')}</span>}
      </header>
      <div className="cols">
        <div>
          {plan?.race && plan.race.date >= today && <RaceLine plan={plan} today={today} />}
          <Today s={s} map={map} today={today} onCardio={onCardio} onStart={onStart} />
          {s.advice?.date === today && <p className="note advice"><b>{s.advice.title || 'Rada na dnes z hodinek'}</b>{s.advice.text}</p>}
          <ConnectCard />
          <InstallCard />
          <section className="block">
            <div className="block-h"><h2>Tento týden</h2></div>
            <WeekStrip s={s} map={map} today={today} onDay={(i, d) => (d.sessions.length ? go(`zaznam/${d.sessions.at(-1).id}`) : go(`plan/${i}`))} />
            <div className="goals" style={{ marginTop: 22 }}>
              <Goal label="Tréninky" value={week.count} target={goals.workouts} show={(v) => num(v)} />
              <Goal label="Čas" value={Math.round(week.sec / 60)} target={goals.minutes} show={fmtMinutes} />
              {goals.volume > 0 && <Goal label="Objem" value={week.volume} target={goals.volume} show={tons} />}
            </div>
          </section>
        </div>
        <div>
          {!s.sync && hasData && !s.dismissed.ucet && (
            <section className="block">
              <div className="note" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <Icon name="cloud" style={{ flex: 'none' }} />
                <div><b style={{ color: 'var(--t1)' }}>Data jsou jen v tomhle telefonu</b><br />S účtem o ně nepřijdeš a uvidíš je i na počítači.
                  <div style={{ display: 'flex', gap: 18, marginTop: 8 }}><button className="link" onClick={() => go('ucet')}>Vytvořit účet</button><button className="link" style={{ color: 'var(--t2)' }} onClick={() => dismiss('ucet')}>Teď ne</button></div></div>
              </div>
            </section>
          )}
          <section className="block">
            <h2>Rady kouče</h2>
            {tips.length > 0 && (
              <ul className="list" style={{ marginBottom: 14 }}>
                {tips.map((t, i) => <li key={i} className="row"><span className={`badge-icon ${TIP_ICON[t.kind][1]}`}><Icon name={TIP_ICON[t.kind][0]} /></span><span className="grow"><b>{t.title}</b><small>{t.text}</small></span></li>)}
              </ul>
            )}
            {hasData ? <CoachReview compact /> : <p className="muted">Po prvním tréninku ti tu appka začne radit, kde přidat a kde ubrat.</p>}
          </section>
          {prs.length > 0 && (
            <section className="block">
              <div className="block-h"><h2>Osobní rekordy</h2><button className="link" onClick={() => go('pokrok')}>Všechny</button></div>
              <div className="prs">
                {prs.slice(0, 4).map((r) => (
                  <button key={r.ex.id} className="pr" onClick={() => go(`pokrok/${r.ex.id}`)}>
                    <span>{r.ex.n}</span>
                    <b>{r.byKg ? `${num(r.best.kg)} kg` : setText(r.ex, r.best)}</b>
                    <small className={r.gain > 0 ? 'gain' : ''}>{r.gain > 0 ? `+${num(r.gain)}${r.byKg ? ' kg' : ''} od prvního tréninku` : r.count === 1 ? 'první záznam' : 'zatím beze změny'}</small>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  )
}
