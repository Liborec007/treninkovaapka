'use client'
// Zjednodušený úvod: velké tlačítko do posilovny, jak je na tom tělo a kolik dát příště
import { useMemo } from 'react'
import { exerciseMap } from '@/lib/exercises.js'
import { forNext, liveSessions, nextUp, weeklyGoals, weekStreak, weekSummary } from '@/lib/engine.js'
import { strain } from '@/lib/load.js'
import { addDays, clock, dow, fmtDateLong, fmtMinutes, relativeDay } from '@/lib/dates.js'
import { count, num, setText, tie } from '@/lib/format.js'
import { dismiss, patchActive, startWorkout, usePlan, useStore, writeLater } from '@/lib/store.js'
import { bareGym, hasWatch } from '@/lib/garmin.js'
import { go, Icon, Logo, Ramp, useNow, useToday } from './ui.jsx'
import { Give } from './Quick.jsx'
import { InstallCard } from './Install.jsx'
import { ConnectCard } from './Watches.jsx'
import { Zones } from './Race.jsx'

const upper = (t) => t && t[0].toUpperCase() + t.slice(1)

// Semafor podle hodinek a tréninků
export function Body({ st, advice }) {
  if (st.level === 'none' && !st.legs && !advice) return null
  const [tone, title, text] =
    st.level === 'high' ? ['bad', 'Dnes uber', `${upper(st.why)}. Appka ti proto u vah řekne míň.`]
      : st.level === 'raised' ? ['up', 'Dnes nepřidávej', `${upper(st.why)}. Zůstaň na váhách z minula.`]
        : st.legs ? ['up', 'Nohy dnes šetři', `${upper(st.legs.when)} dostaly zabrat: ${st.legs.name}, ${num(st.legs.min)} min.`]
          : st.pct !== null ? ['ok', 'Zátěž máš v normě', st.pct < -30 ? 'Poslední týden byl lehčí než obvykle, můžeš přidat.' : 'Podobná jako obvykle, můžeš přidávat.']
            : ['', null, null]
  return (
    <section className={`body-state ${tone}`}>
      {title && <><i /><div><b>{title}</b><p>{text}</p></div></>}
      {advice && <div className="advice"><b>{advice.title || 'Rada z hodinek'}</b><p>{advice.text}</p></div>}
    </section>
  )
}

// Hodinky zapíšou, že se cvičilo, ale ne co. Bez toho není z čeho radit váhy.
function WriteLater({ s, live, today }) {
  const x = live
    .filter((y) => bareGym(y) && y.date >= addDays(today, -2) && y.dur >= 600 && !s.dismissed[`cviky-${y.id}`] && !live.some((z) => z.date === y.date && z.items?.length))
    .sort((a, b) => b.date.localeCompare(a.date) || b.dur - a.dur)[0]
  if (!x || s.active) return null
  return (
    <section className="connect">
      <b>{upper(relativeDay(x.date, today))} v posilovně {fmtMinutes(x.dur / 60)}</b>
      <p>Hodinky zapsaly čas a tep. Dopiš cviky a appka ti řekne, kolik dát příště.</p>
      <button className="icon-btn" aria-label="Teď ne, skrýt" onClick={() => dismiss(`cviky-${x.id}`)}><Icon name="x" size={18} /></button>
      <div className="btn-row"><button className="btn" onClick={() => { writeLater(x); go('trenink') }}>Dopsat cviky</button></div>
    </section>
  )
}

function Running({ start }) {
  const now = useNow(1000)
  return <span className="num">{clock((now - start) / 1000)}</span>
}

export default function SimpleHome({ onCardio }) {
  const store = useStore()
  const today = useToday()
  const plan = usePlan(today)
  const s = useMemo(() => ({ ...store, plan }), [store, plan])
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const st = useMemo(() => strain(s, today), [s.sessions, s.advice, s.profile, today])
  const up = useMemo(() => nextUp(store, map, today), [s.sessions, s.advice, s.profile, store.plan, map, today])
  const week = useMemo(() => weekSummary(s.sessions, map, today), [s.sessions, map, today])
  const goals = useMemo(() => weeklyGoals(s, map, today), [s, map, today])
  const streak = weekStreak(s.sessions, goals.workouts, today)
  const live = useMemo(() => liveSessions(s.sessions), [s.sessions])
  const i = dow(today)
  const day = plan?.days[i]
  const did = live.filter((x) => x.date === today)
  const gymDay = day?.kind === 'strength' && day.items?.length > 0 && !did.some((x) => x.kind === 'strength') && !live.some((x) => x.forDate === today)
  const runDay = day?.kind === 'cardio' && !did.some((x) => x.kind === 'cardio') && !live.some((x) => x.forDate === today)

  const start = () => {
    if (!s.active) {
      if (gymDay) startWorkout(day, i, today)
      else startWorkout({ name: 'Posilovna', env: 'g', items: [] })
      patchActive((a) => { a.picking = true })
    }
    go('trenink')
  }

  return (
    <main className="screen wide simple">
      <header>
        <Logo />
        {streak > 0 && <span className="streak" title="Týdny v řadě se splněným počtem tréninků"><Icon name="flame" size={18} />{count(streak, 'týden', 'týdny', 'týdnů')}</span>}
      </header>
      <div className="cols">
        <div>
          <button className="gym" onClick={start}>
            <span>
              <b>{s.active?.past ? 'Dopsat cviky' : s.active ? 'Pokračovat v tréninku' : 'Jsem v posilovně'}</b>
              <small>{s.active?.past ? 'Rozepsaný trénink z hodinek' : s.active ? <Running start={s.active.start} /> : gymDay ? `Dnes podle plánu: ${day.name}` : 'Napíšeš cvik, kila a opakování'}</small>
            </span>
            <Ramp total={5} />
          </button>
          <button className="btn wide" style={{ marginTop: 10, minHeight: 58 }} onClick={() => onCardio({})}><Icon name="run" />Zapsat běh nebo jiný pohyb</button>
          <WriteLater s={s} live={live} today={today} />
          <Body st={st} advice={s.advice?.date === today ? s.advice : null} />
          <ConnectCard />
          {runDay && (
            <section className="today rest" style={{ marginTop: 12 }}>
              <p className="when">Dnes podle plánu</p>
              <h2>{day.name}</h2>
              <p className="muted">asi {day.cardio.min} min. {day.cardio.note}</p>
              <Zones text={day.cardio.note} />
              <button className="btn wide" onClick={() => onCardio({ ...day.cardio, name: day.name, plan: day.cardio.note, forDate: today })}>Mám hotovo, zapsat</button>
            </section>
          )}
          <InstallCard />
        </div>
        <div>
          <section className="block">
            <h2>{st.level === 'high' ? 'Kolik dát dnes' : 'Kolik dát příště'}</h2>
            {up.length > 0 ? (
              <ul className="list">
                {up.slice(0, 5).map((x) => <li key={x.ex.id}><button className="row" onClick={() => go(`pokrok/${x.ex.id}`)}><span className="grow"><b>{x.ex.n}</b><small>{tie(x.r.dir === 'ease' ? `Naposledy ${setText(x.ex, x.last.best)}, dnes kvůli únavě míň` : forNext(x.r.text))}</small></span><Give ex={x.ex} r={x.r} /></button></li>)}
              </ul>
            ) : <p className="muted">Jakmile něco zapíšeš, uvidíš tu u každého cviku, kolik příště naložit a proč.</p>}
          </section>
          <section className="block">
            <ul className="list">
              <li><button className="row" onClick={() => go('pokrok')}><span className="badge-icon ok"><Icon name="check" /></span><span className="grow"><b>{week.count ? `Tento týden ${count(week.count, 'trénink', 'tréninky', 'tréninků')}` : 'Tento týden zatím nic'}</b><small>{week.count >= goals.workouts ? 'Cíl máš splněný' : week.count ? `Do cíle ještě ${num(goals.workouts - week.count)}` : `Cíl: ${count(goals.workouts, 'trénink', 'tréninky', 'tréninků')}${hasWatch(s) ? '' : '. Hodinky zatím nejsou připojené'}`}{did.length ? `. Dnes: ${[...new Set(did.map((x) => x.name))].join(', ')}` : ''}</small></span><Icon name="right" size={18} /></button></li>
              <li><button className="row" onClick={() => go(plan ? 'plan' : 'plan/zmenit')}><span className="badge-icon"><Icon name="plan" /></span><span className="grow"><b>{plan ? plan.name : 'Chci plán na celý týden'}</b><small>{plan?.race && plan.race.date >= today ? `Závod ${fmtDateLong(plan.race.date)}` : plan ? 'Můj plán' : 'Hotový, vlastní, nebo příprava na závod'}</small></span><Icon name="right" size={18} /></button></li>
            </ul>
          </section>
          {!s.sync && live.length > 0 && !s.dismissed.ucet && (
            <div className="note" style={{ marginTop: 18 }}><b style={{ color: 'var(--t1)' }}>Data jsou jen v tomhle telefonu</b><br />S účtem o ně nepřijdeš.
              <div style={{ display: 'flex', gap: 18, marginTop: 8 }}><button className="link" onClick={() => go('ucet')}>Vytvořit účet</button><button className="link" style={{ color: 'var(--t2)' }} onClick={() => dismiss('ucet')}>Teď ne</button></div></div>
          )}
        </div>
      </div>
    </main>
  )
}
