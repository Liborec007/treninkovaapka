'use client'
import { useMemo, useState } from 'react'
import { ENVS, exerciseMap, fallbackExercise, targetOf } from '@/lib/exercises.js'
import { dayMinutes, exerciseHistory, suggest } from '@/lib/engine.js'
import { CARDIO } from '@/lib/cardio.js'
import { requestPlan } from '@/lib/coach.js'
import { addDays, DAYS, DAYS_LONG, dow, fmtDate, fmtDateYear, weekStart } from '@/lib/dates.js'
import { PHASES, planAt } from '@/lib/race.js'
import { count, num, targetText } from '@/lib/format.js'
import { emptyDay, newId, planFromTemplate, rankTemplates, startKg } from '@/lib/templates.js'
import { finishOnboarding, setPlan, updatePlanDay, useStore } from '@/lib/store.js'
import { ask, go, Icon, NumInput, Seg, Sheet, toast, useToday } from './ui.jsx'
import { ExerciseInfo, ExercisePicker } from './exercises.jsx'
import { begin } from './Start.jsx'
import { daysTo, RaceSetup, RaceStrip, Tests, Zones } from './Race.jsx'

export const GOALS = [['muscle', 'Nabrat svaly'], ['strength', 'Zesílit'], ['fat', 'Zhubnout'], ['fitness', 'Mít kondici']]
export const LEVELS = [['beginner', 'Začínám'], ['intermediate', 'Už cvičím'], ['advanced', 'Pokročilý']]

export const TemplateCard = ({ t, onClick }) => (
  <button className="tpl" onClick={onClick}>
    <b>{t.name}</b>
    <p>{t.desc}</p>
    <span className="dots">{t.days.map((d, i) => <i key={i} className={d.kind}>{DAYS[i]}</i>)}</span>
  </button>
)

function DayItems({ day, s, map, today, onInfo }) {
  return (
    <ul className="list">
      {day.items.map((it, i) => {
        const ex = map[it.ex] || fallbackExercise(it.ex)
        const hist = exerciseHistory(s.sessions, it.ex)
        const r = suggest(ex, it, hist, { today, map })
        const inSs = (k) => day.items[k]?.ss && day.items[k].ss === it.ss
        const ss = it.ss && (inSs(i - 1) || inSs(i + 1)) ? `ss ${inSs(i - 1) ? '' : 'first'} ${inSs(i + 1) ? '' : 'last'}` : ''
        return (
          <li key={i} className={ss}>
            <button className="row" onClick={() => onInfo(it.ex)}>
              <span className="grow"><b>{ex.n}</b><small>{targetText(ex, it)}</small></span>
              {r.kg > 0 && <span className={`tag ${r.dir === 'up' ? 'up' : ''}`}>{r.dir === 'up' && <Icon name="arrowUp" size={15} />}{num(r.kg)} kg</span>}
              <Icon name="right" size={18} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// Plán, o který by člověk nerad přišel: aspoň jeden den v něm není volno
const realPlan = (p) => (p?.days.some((d) => d.kind !== 'rest') ? p : null)

function Replaces({ style }) {
  const { plan } = useStore()
  return realPlan(plan) && <p className="note" style={{ marginTop: 14, ...style }}>Nahradí plán {plan.name}. Zapsané tréninky zůstanou a k původnímu plánu se můžeš vrátit.</p>
}

function TemplatePreview({ t, onClose, onUse }) {
  const s = useStore()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  return (
    <Sheet open={!!t} onClose={onClose} title={t?.name} foot={<button className="btn primary wide" onClick={() => onUse(t)}>Použít tenhle plán</button>}>
      {t && (
        <>
          <p className="muted">{t.desc}</p>
          <Replaces />
          {t.days.map((d, i) => d.kind !== 'rest' && (
            <div key={i} style={{ marginTop: 18 }}>
              <b>{DAYS_LONG[i][0].toUpperCase() + DAYS_LONG[i].slice(1)}: {d.name}</b>
              {d.kind === 'cardio' ? <p className="muted small" style={{ marginTop: 4 }}>{CARDIO[d.cardio.type].name}, {d.cardio.min} min. {d.cardio.note}</p>
                : <ul className="muted small" style={{ marginTop: 4, display: 'grid', gap: 3 }}>{d.items.map((it, k) => <li key={k}>{(map[it.ex] || fallbackExercise(it.ex)).n}, {targetText(map[it.ex] || {}, it)}</li>)}</ul>}
            </div>
          ))}
        </>
      )}
    </Sheet>
  )
}

export function AiPlanForm({ onDone }) {
  const s = useStore()
  const [f, setF] = useState({ goal: s.profile.goal, level: s.profile.level, env: s.profile.env, days: [0, 2, 4], minutes: 60, note: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const run = async () => {
    setBusy(true)
    const res = await requestPlan({ ...f, days: [...f.days].sort((a, b) => a - b) })
    setBusy(false)
    onDone(res)
  }
  return (
    <>
      <div className="field"><span>Cíl</span><div className="chips">{GOALS.map(([k, v]) => <button key={k} className="chip" aria-pressed={f.goal === k} onClick={() => set('goal')(k)}>{v}</button>)}</div></div>
      <div className="field"><span>Zkušenosti</span><Seg label="Zkušenosti" value={f.level} options={LEVELS} onChange={set('level')} /></div>
      <div className="field"><span>Kde</span><Seg label="Kde" value={f.env} options={Object.entries(ENVS).map(([k, v]) => [k, v.name])} onChange={set('env')} /></div>
      <div className="field"><span>Které dny</span>
        <div className="days">{DAYS.map((d, i) => <button key={d} className={f.days.includes(i) ? 'strength' : ''} aria-pressed={f.days.includes(i)} onClick={() => set('days')(f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i])}>{d}<i /></button>)}</div>
      </div>
      <div className="field"><span>Kolik času na trénink</span><Seg label="Čas" value={f.minutes} options={[[30, '30 min'], [45, '45 min'], [60, '60 min'], [90, '90 min']]} onChange={set('minutes')} /></div>
      <label className="field"><span>Na co brát ohled <small>nepovinné</small></span><textarea className="input" maxLength={300} placeholder="Třeba: bolí mě rameno, chci víc nohy, běhám v úterý" value={f.note} onChange={(e) => set('note')(e.target.value)} /></label>
      <Replaces />
      <button className="btn ai wide" style={{ marginTop: 20 }} disabled={busy || !f.days.length} onClick={run}>{busy ? <i className="spin" /> : <Icon name="spark" />}{busy ? 'Skládám plán, chvilku to trvá…' : 'Navrhnout plán'}</button>
    </>
  )
}

export function useAiResult() {
  return (res) => {
    setPlan(res.plan)
    finishOnboarding()
    go('plan')
    toast(res.source === 'ai' ? 'Plán je hotový' : 'AI teď neodpovídá, plán je složený z hotových tréninků', { icon: 'check', ms: 5000 })
  }
}

function Choose({ onCancel }) {
  const s = useStore()
  const [env, setEnv] = useState(s.profile.env)
  const [preview, setPreview] = useState(null)
  const [ai, setAi] = useState(false)
  const [race, setRace] = useState(false)
  const done = useAiResult()
  const use = (t) => { setPlan(planFromTemplate(t, s.profile.level)); setPreview(null); go('plan'); toast(`Plán nastavený: ${t.name}`, { icon: 'check' }) }
  const custom = async () => {
    if (realPlan(s.plan) && !(await ask({ title: 'Začít nový plán?', text: `Začneš s prázdným týdnem. Plán ${s.plan.name} se odloží a můžeš se k němu vrátit.`, yes: 'Začít nový plán' }))) return
    setPlan({ id: newId(), name: 'Můj plán', source: 'custom', days: DAYS.map(emptyDay) })
    go('plan/upravit/0')
  }
  const last = s.lastPlan && s.lastPlan.id !== s.plan?.id ? s.lastPlan : null
  const bringBack = () => { setPlan(last); go('plan'); toast(`Plán ${last.name} je zpátky`, { icon: 'check' }) }
  const list = rankTemplates({ ...s.profile, env }).filter((t) => t.env === env)
  return (
    <main className="screen">
      <header>
        <h1>Vyber plán</h1>
        {onCancel && <button className="icon-btn" onClick={onCancel} aria-label="Zavřít"><Icon name="x" /></button>}
      </header>
      <div className="pick">
        <button onClick={() => setAi(true)}><span className="badge-icon ai"><Icon name="spark" /></span><span><b>Plán od AI</b><small>Řekneš cíl a dny, zbytek složí</small></span></button>
        <button onClick={() => setRace(true)}><span className="badge-icon up"><Icon name="trophy" /></span><span><b>Příprava na závod</b><small>Spartan Sprint, Super nebo Beast, na týdny přesně</small></span></button>
        <button onClick={custom}><span className="badge-icon ok"><Icon name="edit" /></span><span><b>Vlastní plán</b><small>Vybereš si cviky a rozložíš je do týdne</small></span></button>
        {last && <button onClick={bringBack}><span className="badge-icon"><Icon name="left" /></span><span><b>Vrátit plán {last.name}</b><small>Je tu i s tvými úpravami</small></span></button>}
      </div>
      <section className="block">
        <h2>Hotové plány</h2>
        <div style={{ marginBottom: 12 }}><Seg label="Prostředí" value={env} onChange={setEnv} options={Object.entries(ENVS).map(([k, v]) => [k, v.name])} /></div>
        {list.map((t) => <TemplateCard key={t.id} t={t} onClick={() => setPreview(t)} />)}
      </section>
      <TemplatePreview t={preview} onClose={() => setPreview(null)} onUse={use} />
      <Sheet open={ai} onClose={() => setAi(false)} title="Plán od AI">{ai && <AiPlanForm onDone={done} />}</Sheet>
      <Sheet open={race} onClose={() => setRace(false)} title="Příprava na závod">{race && <><Replaces style={{ marginTop: 0 }} /><RaceSetup onDone={() => { setRace(false); go('plan') }} /></>}</Sheet>
    </main>
  )
}

function EditDay({ index }) {
  const s = useStore()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const [adding, setAdding] = useState(false)
  const day = s.plan.days[index]
  const save = (fn) => { const d = structuredClone(day); fn(d); updatePlanDay(index, d) }
  // Přepnutý den si pamatuje, co v něm bylo, včetně názvu a náplně běhu
  const setKind = (kind) => {
    if (kind === day.kind) return
    const { _was = {}, ...now } = day
    const fresh = { rest: emptyDay(), strength: { kind, name: `Trénink ${DAYS[index]}`, env: s.profile.env, items: [] }, cardio: { kind, name: 'Běh', cardio: { type: 'run', min: 40, note: '' } } }
    updatePlanDay(index, { ...(kind === 'rest' ? fresh.rest : _was[kind] || fresh[kind]), _was: { ..._was, ...(day.kind === 'rest' ? {} : { [day.kind]: now }) } })
  }
  const add = (ex) => {
    const [sets, lo, hi] = targetOf(ex)
    save((d) => { d.items.push({ ex: ex.id, sets, lo, hi, kg: startKg(ex, s.profile.level), rest: null, ss: null }) })
  }
  const move = (i, dir) => save((d) => { const [it] = d.items.splice(i, 1); d.items.splice(i + dir, 0, it) })
  // Superserie = spojení s cvikem pod ním
  const link = (i) => save((d) => {
    const a = d.items[i], b = d.items[i + 1]
    if (a.ss && a.ss === b.ss) {
      const old = a.ss
      const fresh = Math.max(0, ...d.items.map((x) => x.ss || 0)) + 1
      for (let k = i + 1; d.items[k]?.ss === old; k++) d.items[k].ss = fresh
      for (const g of [old, fresh]) { const m = d.items.filter((x) => x.ss === g); if (m.length === 1) m[0].ss = null }
    } else {
      const g = a.ss || Math.max(0, ...d.items.map((x) => x.ss || 0)) + 1
      const bg = b.ss
      a.ss = g
      d.items.forEach((x, k) => { if (k === i + 1 || (bg && x.ss === bg)) x.ss = g })
    }
  })
  return (
    <main className="screen">
      <header>
        <button className="icon-btn" onClick={() => go(`plan/${index}`)} aria-label="Zpět na plán" style={{ marginLeft: -10 }}><Icon name="left" /></button>
        <h1 style={{ flex: 1, fontSize: 23 }}>Upravit: {DAYS_LONG[index]}</h1>
      </header>
      <div className="days">{s.plan.days.map((d, i) => <button key={i} className={d.kind} aria-pressed={i === index} onClick={() => go(`plan/upravit/${i}`)}>{DAYS[i]}<i /></button>)}</div>
      <div style={{ marginTop: 18 }}><Seg label="Druh dne" value={day.kind} onChange={setKind} options={[['strength', 'Posilování'], ['cardio', 'Kardio'], ['rest', 'Volno']]} /></div>

      {day.kind === 'rest' && <p className="muted" style={{ marginTop: 18 }}>Tenhle den je volno. Když v něm chceš trénovat, vyber nahoře Posilování nebo Kardio.</p>}
      {day.kind !== 'rest' && !day.role && <label className="field"><span>Název</span><input className="input" key={index + day.kind} defaultValue={day.name} maxLength={40} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== day.name) save((d) => { d.name = v }) }} /></label>}

      {day.kind === 'cardio' && s.plan.race && (
        <div className="field"><span>Náplň</span><Seg label="Náplň běhu" value={day.role || 'own'} options={[['easy', 'Lehký'], ['key', 'Klíčový'], ['long', 'Dlouhý'], ['own', 'Vlastní']]} onChange={(r) => save((d) => { if (r === 'own') delete d.role; else d.role = r })} /><small>{day.role ? 'Délka a náplň se mění každý týden podle přípravy na závod.' : 'Tenhle běh bude každý týden stejný.'}</small></div>
      )}
      {day.kind === 'strength' && s.plan.race && <p className="note" style={{ marginTop: 16 }}>Tady je základ. Série a opakování si příprava upraví podle fáze, například v silové fázi jdou hlavní cviky na 4 až 6 opakování.</p>}
      {day.kind === 'cardio' && !day.role && (
        <>
          <div className="field"><span>Co</span><div className="chips">{Object.entries(CARDIO).map(([k, v]) => <button key={k} className="chip" aria-pressed={day.cardio.type === k} onClick={() => save((d) => { d.cardio.type = k; if (d.name === 'Běh' || Object.values(CARDIO).some((c) => c.name === d.name)) d.name = v.name })}><Icon name={v.icon} size={19} />{v.name}</button>)}</div></div>
          <label className="field"><span>Jak dlouho</span><span className="input-unit"><NumInput value={day.cardio.min} max={600} decimals={false} onChange={(v) => save((d) => { d.cardio.min = v || 0 })} /><i>min</i></span></label>
          <label className="field"><span>Popis</span><textarea className="input" key={index} maxLength={200} defaultValue={day.cardio.note} placeholder="Třeba: 15 min rozklus, 5× 3 min rychle" onBlur={(e) => e.target.value !== day.cardio.note && save((d) => { d.cardio.note = e.target.value })} /></label>
        </>
      )}

      {day.kind === 'strength' && (
        <section className="block" style={{ marginTop: 24 }}>
          <div className="rows">
            {day.items.map((it, i) => {
              const ex = map[it.ex] || fallbackExercise(it.ex)
              const unit = ex.t === 't' ? 'Sekundy' : ex.t === 'd' ? 'Metry' : 'Opakování'
              const linked = (k) => it.ss && day.items[k]?.ss === it.ss
              return (
                <div key={i + it.ex} className={`edit ${linked(i - 1) || linked(i + 1) ? `ss ${linked(i - 1) ? '' : 'first'} ${linked(i + 1) ? '' : 'last'}` : ''}`}>
                  <div className="head">
                    <b>{ex.n}</b>
                    <button className="icon-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`${ex.n} výš`}><Icon name="arrowUp" size={19} /></button>
                    <button className="icon-btn" disabled={i === day.items.length - 1} onClick={() => move(i, 1)} aria-label={`${ex.n} níž`}><Icon name="arrowDown" size={19} /></button>
                    <button className="icon-btn" onClick={() => save((d) => { d.items.splice(i, 1) })} aria-label={`Odebrat ${ex.n}`}><Icon name="trash" size={19} /></button>
                  </div>
                  <div className="nums">
                    <label>Série<NumInput value={it.sets} min={1} max={12} decimals={false} onChange={(v) => save((d) => { d.items[i].sets = v || 1 })} /></label>
                    <div><label htmlFor={`lo${i}`} style={{ marginBottom: 5 }}>{unit}</label>
                      <div className="range">
                        <NumInput id={`lo${i}`} value={it.lo} min={1} max={999} decimals={false} onChange={(v) => save((d) => { d.items[i].lo = v || 1 })} onBlurCapture={() => it.hi < it.lo && save((d) => { d.items[i].hi = d.items[i].lo })} />–
                        <NumInput aria-label={`${unit} nejvýš`} value={it.hi} min={1} max={999} decimals={false} onChange={(v) => save((d) => { d.items[i].hi = v || 1 })} onBlurCapture={() => it.hi < it.lo && save((d) => { d.items[i].hi = d.items[i].lo })} />
                      </div>
                    </div>
                    <label>Pauza (s)<NumInput value={it.rest ?? s.settings.rest} min={0} max={900} decimals={false} onChange={(v) => save((d) => { d.items[i].rest = v })} /></label>
                  </div>
                  {i < day.items.length - 1 && <button className="link small" style={{ marginTop: 0 }} onClick={() => link(i)}>{linked(i + 1) ? 'Zrušit superserii s dalším cvikem' : 'Spojit s dalším cvikem do superserie'}</button>}
                </div>
              )
            })}
          </div>
          {!day.items.length && <div className="empty"><b>Zatím tu nic není</b>Přidej první cvik.</div>}
          <button className="btn primary wide" style={{ marginTop: 14 }} onClick={() => setAdding(true)}><Icon name="plus" />Přidat cvik</button>
        </section>
      )}
      <button className="btn wide" style={{ marginTop: 14 }} onClick={() => go(`plan/${index}`)}>Hotovo</button>
      {adding && <ExercisePicker open onClose={() => setAdding(false)} env={day.env || s.profile.env} exclude={day.items.map((x) => x.ex)} onPick={add} />}
    </main>
  )
}

export default function Plan({ path, onCardio }) {
  const s = useStore()
  const today = useToday()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const [info, setInfo] = useState(null)
  const [menu, setMenu] = useState(false)
  const [shift, setShift] = useState(0)
  const [race, setRace] = useState(false)
  if (!s.plan || path[0] === 'zmenit') return <Choose onCancel={s.plan ? () => go('plan') : null} />
  if (path[0] === 'upravit') return <EditDay key={path[1]} index={Math.min(6, Math.max(0, Number(path[1]) || 0))} />

  const i = /^[0-6]$/.test(path[0]) ? Number(path[0]) : dow(today)
  const date = addDays(today, 7 * shift)
  const plan = planAt(s.plan, date)
  const w = plan.week
  const day = plan.days[i]
  const drop = async () => { setMenu(false); if (await ask({ title: 'Smazat plán?', text: 'Zapsané tréninky a rekordy zůstanou.', yes: 'Smazat plán', danger: true })) setPlan(null) }
  const last = s.lastPlan && s.lastPlan.id !== s.plan.id ? s.lastPlan : null
  return (
    <main className="screen">
      <header><h1>{s.plan.name}</h1><button className="icon-btn" onClick={() => setMenu(true)} aria-label="Možnosti plánu"><Icon name="more" /></button></header>
      {s.plan.why && <p className="muted" style={{ marginBottom: 16 }}>{s.plan.why}</p>}
      {s.plan.race && (
        <section className="race">
          <p className="muted" style={{ margin: '-10px 0 16px' }}>Závod {fmtDateYear(s.plan.race.date)}, {daysTo(Math.round((new Date(s.plan.race.date) - new Date(today)) / 864e5))}.</p>
          <RaceStrip plan={s.plan} no={w?.no} />
          <div className="week-nav">
            <button className="icon-btn" aria-label="Předchozí týden" disabled={!planAt(s.plan, addDays(date, -7)).week} onClick={() => setShift(shift - 1)}><Icon name="left" /></button>
            <div><b>{w ? `${w.no}. týden z ${w.total}` : 'Mimo přípravu'}</b><small>{w ? `${fmtDate(w.from)} až ${fmtDate(w.to)}${shift === 0 ? ', tento týden' : ''}` : ''}</small></div>
            <button className="icon-btn" aria-label="Další týden" disabled={!planAt(s.plan, addDays(date, 7)).week} onClick={() => setShift(shift + 1)}><Icon name="right" /></button>
          </div>
          {w && <p className="phase"><b>{PHASES[w.phase].name}{w.deload ? ', odlehčený týden' : ''}.</b> {w.deload ? 'Míň sérií a kratší běhy, tělo teď dohání, co má odtrénováno.' : PHASES[w.phase].text}</p>}
        </section>
      )}
      <div className="days">{plan.days.map((d, k) => <button key={k} className={d.kind} aria-pressed={k === i} aria-label={`${DAYS[k]}: ${d.name}`} onClick={() => go(`plan/${k}`)}>{DAYS[k]}<i /></button>)}</div>
      <section className="block" style={{ marginTop: 24 }}>
        <div className="block-h"><h2 style={{ fontSize: 23 }}>{day.name}</h2><button className="link" onClick={() => go(`plan/upravit/${i}`)}>Upravit</button></div>
        {day.kind === 'rest' && <p className="muted">Tenhle den je bez tréninku. Klepni na Upravit, když sem chceš něco dát.</p>}
        {day.kind === 'cardio' && (
          <>
            <p className="muted">{CARDIO[day.cardio.type].name}, {day.cardio.min} min</p>
            {day.cardio.note && <p className="note" style={{ marginTop: 12 }}>{day.cardio.note}</p>}
            <Zones text={day.cardio.note} />
            <button className="btn primary wide" style={{ marginTop: 16 }} onClick={() => onCardio({ ...day.cardio, name: day.name, plan: day.cardio.note, forDate: addDays(weekStart(date), i) })}>Zapsat</button>
          </>
        )}
        {day.kind === 'strength' && (
          <>
            <p className="muted" style={{ marginTop: 2 }}>{count(day.items.length, 'cvik', 'cviky', 'cviků')}, asi {dayMinutes(day, s.settings.rest)} min</p>
            <DayItems day={day} s={s} map={map} today={today} onInfo={setInfo} />
            {day.items.length > 0 ? <button className="btn primary wide" style={{ marginTop: 16 }} onClick={() => begin(day, i, s.active, addDays(weekStart(date), i))}>Začít trénink</button>
              : <button className="btn primary wide" onClick={() => go(`plan/upravit/${i}`)}>Přidat cviky</button>}
          </>
        )}
      </section>
      {s.plan.race && <Tests highlight={w?.tests} />}
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
      <Sheet open={race} onClose={() => setRace(false)} title="Závod">{race && <RaceSetup init={s.plan.race} onDone={() => setRace(false)} />}</Sheet>
      <Sheet open={menu} onClose={() => setMenu(false)} title="Plán">
        <label className="field" style={{ marginTop: 0, marginBottom: 10 }}><span>Název plánu</span><input className="input" defaultValue={s.plan.name} maxLength={40} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.plan.name) setPlan({ ...s.plan, name: v }) }} /></label>
        <ul className="list">
          {s.plan.race && <li><button className="row" onClick={() => { setMenu(false); setRace(true) }}><Icon name="trophy" /><span className="grow">Změnit závod nebo datum</span></button></li>}
          <li><button className="row" onClick={() => { setMenu(false); go('plan/zmenit') }}><Icon name="swap" /><span className="grow">Vybrat jiný plán</span></button></li>
          {last && <li><button className="row" onClick={() => { setMenu(false); setPlan(last); toast(`Plán ${last.name} je zpátky`, { icon: 'check' }) }}><Icon name="left" /><span className="grow">Vrátit plán {last.name}</span></button></li>}
          <li><button className="row" style={{ color: 'var(--bad)' }} onClick={drop}><Icon name="trash" /><span className="grow">Smazat plán</span></button></li>
        </ul>
      </Sheet>
    </main>
  )
}
