'use client'
// Zjednodušený zápis: co cvičíš, kolik kilo, kolikrát. Radu, pauzu i uložení řeší appka.
import { useEffect, useMemo, useState } from 'react'
import { exerciseMap, fallbackExercise, MUSCLES, rankExercises, searchExercises } from '@/lib/exercises.js'
import { exerciseHistory, nextUp } from '@/lib/engine.js'
import { readSets, splitEntry } from '@/lib/entry.js'
import { clock, dayKey, fmtMinutes, relativeDay } from '@/lib/dates.js'
import { count, num, setText, targetText, tie } from '@/lib/format.js'
import { buzz } from '@/lib/native.js'
import { addCustomExercise, discardWorkout, finishWorkout, logSets, patchActive, pickExercise, useStore } from '@/lib/store.js'
import { ask, go, Icon, Stepper, toast, useNow, useToday } from './ui.jsx'
import { beep, doneCount, HINT_ICON, isRecord, RestDock, unlockAudio, useAwake } from './Workout.jsx'
import { ExerciseInfo, PhotoFinder } from './exercises.jsx'

// Kolik si dnes nebo příště dát, krátce
export const giveText = (ex, r) => (r.kg > 0 && ex.t !== 'b' ? `${num(r.kg)} kg` : `${num(r.n)}${ex.t === 't' ? ' s' : ex.t === 'd' ? ' m' : '×'}${r.kg > 0 ? ` + ${num(r.kg)} kg` : ''}`)

export function Give({ ex, r }) {
  if (r.dir === 'variant') return <span className="give up"><Icon name="arrowUp" size={18} />těžší</span>
  const dir = { up: 'up', ease: 'down', down: 'down', back: 'down' }[r.dir]
  return <span className={`give ${dir || ''}`}>{dir && <Icon name={dir === 'up' ? 'arrowUp' : 'arrowDown'} size={18} />}{giveText(ex, r)}</span>
}

const setsText = (ex, sets) => (sets.length > 1 && sets.every((x) => x.kg === sets[0].kg && x.n === sets[0].n) ? `${count(sets.length, 'série', 'série', 'sérií')} ${setText(ex, sets[0])}` : sets.map((x) => setText(ex, x)).join(', '))

// Zapíše série a ozve se, když je to rekord
function record(s, ex, sets, today = []) {
  unlockAudio()
  const past = exerciseHistory(s.sessions, ex.id)
  const best = sets.find((x) => isRecord(ex, x, past, today))
  logSets(sets)
  if (s.settings.vibrate) buzz('tap')
  if (best) toast(`Nový rekord: ${setText(ex, best)}`, { kind: 'record', icon: 'trophy' })
}

const PARTS = { chest: 'Prsa', back: 'Záda', shoulders: 'Ramena', biceps: 'Biceps', triceps: 'Triceps', quads: 'Stehna vpředu', hams: 'Stehna vzadu', glutes: 'Zadek', calves: 'Lýtka', core: 'Břicho' }

function Pick({ s, a, map, today }) {
  const [text, setText_] = useState('')
  const [part, setPart] = useState(null)
  const up = useMemo(() => nextUp(s, map, today), [s.sessions, s.advice, s.profile, s.plan, map, today])
  const used = useMemo(() => { const m = new Map(); for (const x of s.sessions) if (!x.deleted) for (const it of x.items || []) m.set(it.ex, (m.get(it.ex) || 0) + 1); return m }, [s.sessions])
  const exOf = (id) => map[id] || fallbackExercise(id)

  const { q, tail } = splitEntry(text)
  const last = a.items[a.focus] // „65x6“ bez názvu patří k poslednímu cviku
  const found = q ? rankExercises(searchExercises(map, { q }), q, used).slice(0, 8) : tail && last ? [exOf(last.ex)] : []
  const expect = (ex) => up.find((x) => x.ex.id === ex.id)?.r.kg || 0
  const read = (ex) => (tail ? readSets(tail, ex, expect(ex)) : { sets: [], kg: null })

  const choose = (ex) => {
    const { sets, kg } = read(ex)
    const today = a.items.find((it) => it.ex === ex.id)?.sets.filter((x) => x.done)
    pickExercise(ex)
    if (sets.length) record(s, ex, sets, today)
    else if (kg) patchActive((d) => { const it = d.items[d.focus]; it.hint = { ...it.hint, kg }; for (const x of it.sets) if (!x.done) x.kg = kg })
    scrollTo(0, 0)
  }
  const create = () => {
    const n = q[0].toUpperCase() + q.slice(1)
    choose({ ...addCustomExercise({ n, m: 'full', t: 'w' }), eq: 'ot', env: 'gho', n, t: 'w', m: 'full' })
  }

  const planned = a.items.filter((it) => !it.free && it.sets.some((x) => !x.done))
  const written = a.items.filter((it) => doneCount(it) > 0)
  const inside = new Set([...planned, ...written].map((it) => it.ex))
  const due = up.filter((x) => !inside.has(x.ex.id) && x.days > 0).slice(0, 6)
  const top = found[0] && read(found[0]).sets

  return (
    <>
      <h1>{a.past ? 'Co se cvičilo?' : 'Co cvičíš?'}</h1>
      <form className="ask-ex" onSubmit={(e) => { e.preventDefault(); found[0] ? choose(found[0]) : q && create() }}>
        <input className="input" type="text" enterKeyHint="go" autoComplete="off" autoCorrect="off" spellCheck={false} aria-label="Co cvičíš" placeholder="Napiš cvik, třeba benč" value={text} onChange={(e) => setText_(e.target.value)} />
        {text && <button type="button" className="icon-btn" aria-label="Smazat text" onClick={() => setText_('')}><Icon name="x" /></button>}
      </form>

      {text.trim() ? (
        <>
          {top?.length > 0 && <button className="btn primary wide save" onClick={() => choose(found[0])}><span>Zapsat {found[0].n}<small>{setsText(found[0], top)}</small></span></button>}
          <ul className="list" style={{ marginTop: 10 }}>
            {(top?.length ? found.slice(1) : found).map((ex) => (
              <li key={ex.id}><button className="row" onClick={() => choose(ex)}><span className="grow"><b>{ex.n}</b><small>{read(ex).sets.length ? `zapsat ${setsText(ex, read(ex).sets)}` : used.has(ex.id) ? `minule ${setsText(ex, up.find((x) => x.ex.id === ex.id)?.last.sets || [])}`.replace(/minule $/, 'už znáš') : ex.cue || MUSCLES[ex.m]}</small></span><Icon name="right" /></button></li>
            ))}
          </ul>
          {q && <button className="btn line wide" style={{ marginTop: 14 }} onClick={create}><Icon name="plus" />Přidat nový cvik „{q.slice(0, 22)}“</button>}
          {!q && !last && <p className="muted" style={{ marginTop: 14 }}>Napiš k číslům i cvik, třeba „benč 60x8“.</p>}
        </>
      ) : (
        <>
          <p className="muted" style={{ marginTop: 10 }}>Můžeš to napsat i najednou: <button className="link" onClick={() => setText_('benč 60x8')}>benč 60x8</button></p>
          {planned.length > 0 && (
            <section className="block"><h2>Dnes podle plánu</h2>
              <ul className="list">{planned.map((it) => { const ex = exOf(it.ex); const next = it.sets.find((x) => !x.done); return <li key={it.uid}><button className="row" onClick={() => choose(ex)}><span className="grow"><b>{ex.n}</b><small>{targetText(ex, it)}{doneCount(it) ? `, hotovo ${doneCount(it)}` : ''}</small></span><Give ex={ex} r={{ dir: it.hint.dir, kg: next.kg, n: next.n }} /></button></li> })}</ul>
            </section>
          )}
          {written.length > 0 && (
            <section className="block"><h2>{a.past ? 'Zapsáno' : 'Dnes zapsáno'}</h2>
              <ul className="list">{written.map((it) => { const ex = exOf(it.ex); return <li key={it.uid}><button className="row" onClick={() => choose(ex)}><span className="badge-icon ok"><Icon name="check" /></span><span className="grow"><b>{ex.n}</b><small>{it.sets.filter((x) => x.done).map((x) => setText(ex, x)).join(', ')}</small></span><Icon name="plus" /></button></li> })}</ul>
            </section>
          )}
          {due.length > 0 && (
            <section className="block"><h2>Z minulých tréninků</h2>
              <ul className="list">{due.map((x) => <li key={x.ex.id}><button className="row" onClick={() => choose(x.ex)}><span className="grow"><b>{x.ex.n}</b><small>minule {setText(x.ex, x.last.best)}</small></span>{a.past ? <Icon name="right" /> : <Give ex={x.ex} r={x.r} />}</button></li>)}</ul>
            </section>
          )}
          <section className="block"><h2>Nevíš, jak se cvik jmenuje?</h2>
            <div className="chips">{Object.entries(PARTS).map(([m, name]) => <button key={m} className="chip" aria-pressed={part === m} onClick={() => setPart(part === m ? null : m)}>{name}</button>)}</div>
            {part && <ul className="list" style={{ marginTop: 8 }}>{searchExercises(map, { muscle: part, env: a.env }).map((ex) => <li key={ex.id}><button className="row" onClick={() => choose(ex)}><span className="grow"><b>{ex.n}</b><small>{ex.cue}</small></span><Icon name="right" /></button></li>)}</ul>}
            <div style={{ marginTop: 12 }}><PhotoFinder env={a.env} map={map} onPick={choose} big /></div>
          </section>
        </>
      )}
    </>
  )
}

function Log({ s, a, item, ex, harder, onInfo }) {
  const done = item.sets.filter((x) => x.done)
  const open = item.sets.find((x) => !x.done)
  const base = done.at(-1) || open || item.hint
  const [kg, setKg] = useState(base.kg ?? null)
  const [n, setN] = useState(base.n ?? null)
  const [extra, setExtra] = useState([...item.sets, ...item.prev, item.hint].some((x) => x.kg > 0))
  const weighted = ex.t === 'w' || ex.load
  const showKg = weighted || (ex.add && extra)
  const unit = ex.t === 't' ? 'sekundy' : ex.t === 'd' ? 'metry' : 'opakování'
  const kgStep = ex.eq === 'db' ? (kg < 10 ? 1 : 2) : ex.eq === 'kb' ? 4 : 2.5
  const missing = ex.t === 'w' && !kg && !ex.custom ? 'kila' : !n ? unit : null
  const planned = !item.free
  const full = planned && !open
  const left = a.items.filter((it) => it !== item && !it.free && it.sets.some((x) => !x.done))

  // Stopky u cviků na čas
  const [since, setSince] = useState(null)
  const now = useNow(200, !!since)
  const secs = since ? Math.max(0, Math.floor((now - since) / 1000)) : 0
  useEffect(() => { if (since && n && secs === n) { if (s.settings.sound) beep(); if (s.settings.vibrate) buzz('end') } }, [secs])

  const write = (measured) => record(s, ex, [{ kg: showKg ? kg : 0, n: measured ?? n }], done)
  const undo = (x) => patchActive((d) => {
    const it = d.items[d.focus]
    const i = it.sets.findIndex((y) => y.doneAt === x.doneAt && y.kg === x.kg && y.n === x.n && y.done)
    if (it.free) it.sets.splice(i, 1)
    else { it.sets[i].done = false; delete it.sets[i].doneAt }
    d.restEnd = null
  })
  const other = () => { patchActive((d) => { d.picking = true }); scrollTo(0, 0) }

  return (
    <>
      <div className="name"><h1 className={ex.n.length > 17 ? 'long' : ''}>{ex.n}</h1><button className="link" onClick={onInfo}>Jak na to</button></div>
      {planned && <p className="muted">V plánu {targetText(ex, item)}</p>}
      {a.past ? item.prev.length > 0 && <p className="muted">Minule {setsText(ex, item.prev)}</p> : (
        <div className={`hint ${item.hint.dir === 'ease' ? 'down' : item.hint.dir || ''}`}>
          <Icon name={HINT_ICON[item.hint.dir] || 'info'} size={22} />
          <span>{tie(item.hint.text) || 'Tenhle cvik tu ještě nemáš. Napiš, co dáš, a příště už ti řeknu, kolik naložit.'}</span>
        </div>
      )}
      {harder && !done.length && !a.past && <button className="btn wide" style={{ marginTop: 10 }} onClick={() => pickExercise(harder)}>{harder.n}<Icon name="right" size={20} /></button>}

      {since ? (
        <div className="entry one"><div className="step" role="timer"><label>{n ? `cíl ${n} s` : 'sekundy'}</label><div><b className="ticking">{secs}</b></div></div></div>
      ) : (
        <div className={`entry ${showKg ? '' : 'one'}`}>
          {showKg && <Stepper blank label={weighted ? 'kila' : 'závaží navíc'} value={kg} step={kgStep} start={ex.kg || 5} max={500} onChange={setKg} />}
          <Stepper blank label={unit} value={n} step={ex.t === 't' || ex.t === 'd' ? 5 : 1} start={item.lo || 8} max={999} decimals={false} onChange={setN} />
        </div>
      )}
      {since ? <button className="btn primary wide save" onClick={() => { setSince(null); write(Math.max(1, secs)) }}>Stop a zapsat</button>
        : full ? null
          : <button className="btn primary wide save" disabled={!!missing} onClick={() => write()}>{missing ? `Napiš ${missing}` : `Zapsat ${done.length + 1}. sérii`}</button>}
      {full && <button className="btn primary wide save" onClick={() => (left[0] ? pickExercise({ id: left[0].ex }) : other())}>{left[0] ? 'Další cvik z plánu' : 'Další cvik'}</button>}
      {ex.t === 't' && !since && !full && !a.past && <button className="btn wide" style={{ marginTop: 10 }} onClick={() => { unlockAudio(); setSince(Date.now()) }}><Icon name="timer" />Změřit stopkami</button>}
      {ex.add && !extra && <button className="link" style={{ marginTop: 14, display: 'block' }} onClick={() => { setExtra(true); setKg(kg || 2.5) }}>Cvičím se závažím navíc</button>}

      {done.length > 0 && (
        <ul className="list written">
          {done.map((x, i) => <li key={`${x.doneAt}-${i}`} className="row"><span className="no">{i + 1}.</span><b className="grow">{setText(ex, x)}</b><button className="icon-btn" aria-label={`Smazat ${i + 1}. sérii`} onClick={() => undo(x)}><Icon name="x" /></button></li>)}
        </ul>
      )}
      {full ? <button className="btn wide" style={{ marginTop: 10 }} disabled={!!missing} onClick={() => write()}>Zapsat ještě jednu sérii</button>
        : <button className="btn wide other" style={{ marginTop: 14 }} onClick={other}>Další cvik<Icon name="right" size={20} /></button>}
      {full && left[0] && <button className="link" style={{ marginTop: 16, display: 'block' }} onClick={other}>Chci jiný cvik</button>}
    </>
  )
}

export default function Quick() {
  const s = useStore()
  const a = s.active
  const today = useToday()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const now = useNow(1000, !!a && !a.past)
  const [info, setInfo] = useState(null)
  useAwake(s.settings.awake && !a?.past)
  useEffect(() => { if (!a) go('') }, [a])
  if (!a) return null

  const item = a.picking ? null : a.items[a.focus]
  const ex = item && (map[item.ex] || fallbackExercise(item.ex))
  const sets = a.items.reduce((k, it) => k + doneCount(it), 0)
  const finish = async () => {
    if (!sets) {
      if (a.past || (await ask({ title: 'Nic není zapsané', text: 'Když teď skončíš, trénink se neuloží.', yes: 'Skončit bez uložení', no: 'Ještě cvičím', danger: true }))) { discardWorkout(); go('') }
      return
    }
    const exs = a.items.filter((it) => doneCount(it)).length
    if (!(await ask({ title: 'Máš hotovo?', text: `Zapsáno: ${count(exs, 'cvik', 'cviky', 'cviků')}, ${count(sets, 'série', 'série', 'sérií')}.`, yes: 'Ano, uložit trénink', no: a.past ? 'Ještě píšu' : 'Ještě cvičím' }))) return
    const id = finishWorkout()
    if (id) go(`souhrn/${id}`)
  }

  return (
    <main className="screen bare quick" style={{ paddingBottom: 150 }}>
      <div className="wtop">
        <div className="bar">
          <button className="icon-btn" onClick={() => (item ? patchActive((d) => { d.picking = true }) : go(''))} aria-label={item ? 'Zpět na výběr cviku' : 'Zpět domů, trénink poběží dál'}><Icon name="left" /></button>
          <div><b>{a.name}</b><span className="num">{a.past ? `${relativeDay(dayKey(new Date(a.start)))}, ${fmtMinutes(a.dur / 60)}` : clock((now - a.start) / 1000)}</span></div>
          <button className="btn s" onClick={finish}>{a.past && sets ? 'Uložit' : 'Končím'}</button>
        </div>
      </div>
      {item ? <Log key={item.uid} s={s} a={a} item={item} ex={ex} harder={map[item.hint.next]} onInfo={() => setInfo(item.ex)} /> : <Pick s={s} a={a} map={map} today={today} />}
      {a.restEnd && <RestDock active={a} settings={s.settings} label={!item ? 'Pauza' : !item.free && item.sets.every((x) => x.done) ? 'Pauza, pak další cvik' : `Pauza, pak ${doneCount(item) + 1}. série`} />}
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
    </main>
  )
}
