'use client'
import { bareGym } from '@/lib/garmin.js'
import { useMemo, useState } from 'react'
import { ENVS, exerciseMap, fallbackExercise } from '@/lib/exercises.js'
import { exerciseHistory, forNext, newRecords, sessionSets, sessionVolume, suggest, targetFor } from '@/lib/engine.js'
import { strain } from '@/lib/load.js'
import { CARDIO } from '@/lib/cardio.js'
import { COACH_ERRORS, requestReview } from '@/lib/coach.js'
import { addDays, dayKey, fmtDateLong, fmtMinutes } from '@/lib/dates.js'
import { plannedNext } from '@/lib/race.js'
import { num, plural, setText, tie, tons, unitOf } from '@/lib/format.js'
import { deleteSession, saveCoach, saveSession, useStore, writeLater } from '@/lib/store.js'
import { ask, go, Icon, NumInput, Ramp, Sheet, toast } from './ui.jsx'
import { cardioDetail, CardioSheet } from './cardio.jsx'
import { Give } from './Quick.jsx'

const FEEL = ['Lehký', 'Příjemný', 'Těžký', 'Velmi těžký', 'Naplno']
const FEEL3 = [[1, 'Lehké'], [2, 'Akorát'], [4, 'Těžké']] // zjednodušené, řídí se podle toho rada na příště

export function CoachReview({ compact }) {
  const s = useStore()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const run = async () => {
    setBusy(true)
    setError(null)
    const res = await requestReview(s, map)
    setBusy(false)
    if (res.review) saveCoach(res.review)
    else setError(COACH_ERRORS[res.error] || COACH_ERRORS.unavailable)
  }
  const c = s.coach
  const fresh = c && s.sessions.every((x) => (x.updatedAt || 0) <= c.at || x.deleted)
  return (
    <div>
      {c && (
        <>
          <p style={{ fontSize: 17, fontWeight: 600 }}>{c.headline}</p>
          <ul className="list" style={{ marginTop: 6 }}>
            {c.tips.map((t, i) => <li key={i} className="row"><span className="badge-icon ai"><Icon name="spark" /></span><span className="grow"><b>{t.title}</b><small>{t.text}</small></span></li>)}
          </ul>
        </>
      )}
      {error && <p className="note" style={{ margin: '10px 0' }}>{error}</p>}
      {!fresh && (
        <button className={`btn ai ${compact ? 's' : 'wide'}`} style={{ marginTop: c || error ? 10 : 0 }} onClick={run} disabled={busy}>
          {busy ? <i className="spin" /> : <Icon name="spark" />}{busy ? 'Procházím záznamy…' : c ? 'Nový rozbor' : 'Rozbor od AI kouče'}
        </button>
      )}
      {!c && !compact && <p className="muted small" style={{ marginTop: 8 }}>AI dostane jen čísla z tréninků, bez jména a poznámek.</p>}
    </div>
  )
}

function EditSession({ session, map, onClose }) {
  const [d, setD] = useState(() => structuredClone(session))
  const up = (fn) => setD((x) => { const y = structuredClone(x); fn(y); return y })
  const save = () => {
    const items = d.items.map((it) => ({ ...it, sets: it.sets.filter((x) => x.n > 0).map((x) => ({ kg: x.kg || 0, n: x.n })) })).filter((it) => it.sets.length)
    if (!items.length && session.items.length) return toast('Nech v tréninku aspoň jednu sérii.')
    saveSession({ ...d, name: d.name.trim() || 'Trénink', items, start: d.date === session.date ? session.start : new Date(`${d.date}T12:00:00`).getTime() })
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Upravit trénink" foot={<button className="btn primary wide" onClick={save}>Uložit změny</button>}>
      <div className="two">
        <label className="field"><span>Název</span><input className="input" value={d.name} maxLength={40} onChange={(e) => up((x) => { x.name = e.target.value })} /></label>
        <label className="field"><span>Den</span><input className="input" type="date" value={d.date} max={dayKey()} onChange={(e) => e.target.value && up((x) => { x.date = e.target.value })} /></label>
      </div>
      <label className="field"><span>Délka</span><span className="input-unit"><NumInput value={Math.round(d.dur / 60)} max={600} decimals={false} onChange={(v) => up((x) => { x.dur = (v || 0) * 60 })} /><i>min</i></span></label>
      {d.items.map((it, i) => {
        const ex = map[it.ex] || fallbackExercise(it.ex)
        const kg = ex.t === 'w' || ex.load || ex.add || it.sets.some((x) => x.kg > 0)
        return (
          <div key={i} style={{ marginTop: 22 }}>
            <b>{ex.n}</b>
            {it.sets.map((x, j) => (
              <div key={j} style={{ display: 'grid', gridTemplateColumns: kg ? '1fr 1fr 44px' : '1fr 44px', gap: 8, marginTop: 8 }}>
                {kg && <span className="input-unit"><NumInput value={x.kg} max={500} aria-label={`Váha, série ${j + 1}`} onChange={(v) => up((y) => { y.items[i].sets[j].kg = v ?? 0 })} /><i>kg</i></span>}
                <span className="input-unit"><NumInput value={x.n} max={999} decimals={false} aria-label={`${unitOf(ex)}, série ${j + 1}`} onChange={(v) => up((y) => { y.items[i].sets[j].n = v ?? 0 })} /><i>{unitOf(ex)}</i></span>
                <button className="icon-btn" aria-label={`Smazat sérii ${j + 1}`} onClick={() => up((y) => { y.items[i].sets.splice(j, 1) })}><Icon name="trash" /></button>
              </div>
            ))}
            <button className="link" style={{ marginTop: 2 }} onClick={() => up((y) => { y.items[i].sets.push({ ...(y.items[i].sets.at(-1) || { kg: 0, n: 8 }) }) })}>Přidat sérii</button>
          </div>
        )
      })}
    </Sheet>
  )
}

export default function Summary({ id, fresh }) {
  const s = useStore()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const [editing, setEditing] = useState(false)
  const x = s.sessions.find((y) => y.id === id && !y.deleted)
  const records = useMemo(() => (x?.items ? newRecords(x, s.sessions, map) : []), [x, s.sessions, map])
  const back = () => (fresh ? go('') : history.length > 1 ? history.back() : go('pokrok'))

  if (!x) return <main className="screen bare"><div className="empty" style={{ marginTop: 60 }}><b>Tenhle záznam tu není</b>Možná byl smazaný na jiném zařízení.<br /><button className="btn" onClick={() => go('')}>Domů</button></div></main>

  const strength = x.kind === 'strength'
  const vol = strength ? sessionVolume(x, map) : 0
  const before = strength ? s.sessions.filter((y) => !y.deleted && y.kind === 'strength' && y.name === x.name && y.start < x.start).sort((a, b) => b.start - a.start)[0] : null
  const diff = before && sessionVolume(before, map) > 0 ? Math.round((vol / sessionVolume(before, map) - 1) * 100) : null
  const targets = fresh ? plannedNext(s.plan, addDays(dayKey(), x.date === dayKey() ? 1 : 0)) : {}
  const next = strength && fresh ? x.items.map((it) => {
    const ex = map[it.ex] || fallbackExercise(it.ex)
    const hist = exerciseHistory(s.sessions, it.ex)
    return { ex, r: suggest(ex, targetFor(ex, hist, targets[it.ex]), hist, { map }) }
  }) : []
  const { simple } = s.settings
  const load = next.length ? strain(s) : null
  const feel = strength && (
    <section className="block">
      <h2>{simple ? 'Jaké to bylo?' : 'Jaký to byl trénink?'}</h2>
      {simple ? <div className="feel">{FEEL3.map(([v, f]) => <button key={v} aria-pressed={x.rpe === v || (v === 2 && x.rpe === 3) || (v === 4 && x.rpe === 5)} onClick={() => saveSession({ ...x, rpe: v })}>{f}</button>)}</div>
        : <div className="rpe">{FEEL.map((f, i) => <button key={f} aria-pressed={x.rpe === i + 1} onClick={() => saveSession({ ...x, rpe: x.rpe === i + 1 ? null : i + 1 })}>{f}</button>)}</div>}
    </section>
  )
  const remove = async () => {
    if (await ask({ title: 'Smazat záznam?', text: 'Zmizí i ze statistik a rekordů.', yes: 'Smazat', danger: true })) { back(); deleteSession(x.id) }
  }

  return (
    <main className="screen bare">
      {!fresh && (
        <header>
          <button className="icon-btn" onClick={back} aria-label="Zpět" style={{ marginLeft: -10 }}><Icon name="left" /></button>
          <span style={{ display: 'flex' }}>
            <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Upravit"><Icon name="edit" /></button>
            <button className="icon-btn" onClick={remove} aria-label="Smazat"><Icon name="trash" /></button>
          </span>
        </header>
      )}
      <div className="finish">
        {strength ? <Ramp total={5} done={5} from={36} /> : <span className="badge-icon blue" style={{ margin: '0 auto 14px', width: 60, height: 60 }}><Icon name={CARDIO[x.cardio.type]?.icon || 'run'} size={30} /></span>}
        <h1>{fresh ? `${x.name}: hotovo` : x.name}</h1>
        <p className="muted" style={{ marginTop: 4 }}>{fmtDateLong(x.date)}{strength && ENVS[x.env] && ENVS[x.env].name !== x.name ? `, ${ENVS[x.env].name.toLowerCase()}` : ''}</p>
        {strength ? (
          <div className="stats">
            <div className="stat"><b>{x.dur ? fmtMinutes(x.dur / 60) : '–'}</b><span>čas</span></div>
            {x.items.length > 0 && <div className="stat"><b>{sessionSets(x)}</b><span>{plural(sessionSets(x), 'série', 'série', 'sérií')}</span></div>}
            {vol > 0 && <div className="stat"><b>{tons(vol)}</b><span>objem</span></div>}
            {x.hr > 0 && <div className="stat"><b>{x.hr}</b><span>průměrný tep</span></div>}
            {x.hrMax > 0 && !x.items.length && <div className="stat"><b>{x.hrMax}</b><span>nejvyšší tep</span></div>}
          </div>
        ) : <p style={{ marginTop: 14, fontSize: 18, fontWeight: 600 }}>{cardioDetail(x.cardio)}</p>}
        {diff !== null && diff !== 0 && <p style={{ marginTop: 14 }}>Objem {diff > 0 ? `o ${diff} % vyšší` : `o ${-diff} % nižší`} než minule.</p>}
      </div>

      {records.length > 0 && (
        <section className="block">
          <h2>{records.length === 1 ? 'Nový rekord' : 'Nové rekordy'}</h2>
          <ul className="list">
            {records.map((r) => <li key={r.ex.id} className="row"><span className="badge-icon ok"><Icon name="trophy" /></span><span className="grow"><b>{r.ex.n}</b><small>dosud {setText(r.ex, r.prev)}</small></span><b className="end">{setText(r.ex, r.now)}</b></li>)}
          </ul>
        </section>
      )}

      {simple && fresh && feel}

      {next.length > 0 && (
        <section className="block">
          <h2>{simple ? 'Kolik dát příště' : 'Příště'}</h2>
          <ul className="list">
            {next.map(({ ex, r }) => (
              <li key={ex.id} className="row">
                <span className="grow"><b>{ex.n}</b><small>{tie(forNext(r.text))}</small></span>
                {simple ? <Give ex={ex} r={r} /> : (
                  <>
                    {r.dir === 'up' && <span className="tag up"><Icon name="arrowUp" size={15} />{r.kg > 0 ? `${num(r.kg)} kg` : num(r.n)}</span>}
                    {r.dir === 'down' && <span className="tag"><Icon name="arrowDown" size={15} />{num(r.kg)} kg</span>}
                  </>
                )}
              </li>
            ))}
          </ul>
          {(load.level === 'high' || load.level === 'raised') && <p className="note up" style={{ marginTop: 12 }}>{load.why[0].toUpperCase() + load.why.slice(1)}. Jestli to do příště nepoleví, appka ti sama řekne, ať nepřidáváš.</p>}
        </section>
      )}

      {bareGym(x) && (
        <div style={{ marginTop: 22 }}>
          <p className="note">Hodinky zapsaly čas a tep, cviky neznají. Dopiš je a appka ti řekne, kolik dát příště. Když trénink zapisuješ v appce rovnou, spojí se obojí samo.</p>
          {!s.active && <button className="btn primary wide" style={{ marginTop: 12 }} onClick={() => { writeLater(x); go('trenink') }}>Dopsat cviky</button>}
        </div>
      )}

      {!fresh && strength && x.items.length > 0 && (
        <section className="block">
          <h2>Cviky</h2>
          <ul className="list">
            {x.items.map((it, i) => { const ex = map[it.ex] || fallbackExercise(it.ex); return <li key={i} className="row"><span className="grow"><b>{ex.n}</b><small>{it.sets.map((y) => setText(ex, y)).join(', ')}</small></span></li> })}
          </ul>
        </section>
      )}

      {!(simple && fresh) && (
        <>
          {feel || <section className="block"><h2>Jaký to byl trénink?</h2><div className="rpe">{FEEL.map((f, i) => <button key={f} aria-pressed={x.rpe === i + 1} onClick={() => saveSession({ ...x, rpe: x.rpe === i + 1 ? null : i + 1 })}>{f}</button>)}</div></section>}
          <label className="field"><span className="sr">Poznámka</span><textarea key={x.id} className="input" placeholder="Poznámka pro příště" maxLength={300} defaultValue={x.note} onBlur={(e) => e.target.value !== x.note && saveSession({ ...x, note: e.target.value })} /></label>
        </>
      )}

      {fresh && strength && !simple && <section className="block"><h2>AI kouč</h2><CoachReview /></section>}
      {fresh && <button className="btn primary wide" style={{ marginTop: 28 }} onClick={() => go('')}>Zavřít</button>}

      {editing && strength && <EditSession session={x} map={map} onClose={() => setEditing(false)} />}
      {!strength && <CardioSheet open={editing} onClose={() => setEditing(false)} session={x} />}
    </main>
  )
}
