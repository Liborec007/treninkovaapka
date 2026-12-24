'use client'
import { useMemo, useRef, useState } from 'react'
import { ENVS, EQUIPMENT, MUSCLES, muscleName, nameHit, searchExercises, exerciseMap } from '@/lib/exercises.js'
import { exerciseHistory, personalRecords } from '@/lib/engine.js'
import { COACH_ERRORS, identifyPhoto } from '@/lib/coach.js'
import { addCustomExercise, useStore } from '@/lib/store.js'
import { fmtDate, fmtDateYear, relativeDay } from '@/lib/dates.js'
import { setText } from '@/lib/format.js'
import { Icon, LineChart, Seg, Sheet } from './ui.jsx'

const byName = (a, b) => a.n.localeCompare(b.n, 'cs')
const metricOf = (ex, hist) => (ex.t === 'w' || hist.some((h) => h.top > 0) ? 'kg' : 'n')

// Fotka stroje → návrh cviku
export function PhotoFinder({ env, map, onPick, big }) {
  const input = useRef(null)
  const [state, setState] = useState(null) // null | { busy } | { error } | { photo, url }

  const run = async (file) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setState({ busy: true, url })
    const res = await identifyPhoto(file, env)
    setState(res.photo ? { photo: res.photo, url } : { error: res.error, url })
  }
  const matches = state?.photo?.matches.filter((m) => map[m.id]) || []

  return (
    <div>
      <input ref={input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { run(e.target.files[0]); e.target.value = '' }} />
      <button className={`btn wide ai ${big ? '' : 's'}`} onClick={() => input.current.click()} disabled={state?.busy}>
        {state?.busy ? <i className="spin" /> : <Icon name="camera" />}
        {state?.busy ? 'Poznávám stroj…' : state ? 'Vyfotit znovu' : 'Vyfotit stroj a poznat cvik'}
      </button>
      {state?.url && (state.photo || state.error) && (
        <div style={{ display: 'flex', gap: 14, marginTop: 14 }}>
          <img src={state.url} alt="Tvoje fotka" style={{ width: 92, height: 92, objectFit: 'cover', borderRadius: 14, flex: 'none' }} />
          <div style={{ minWidth: 0 }}>
            {state.error && <p>{state.error === 'image' ? COACH_ERRORS.image : state.error === 'offline' ? 'Poznání z fotky potřebuje internet. Najdi cvik podle názvu nebo partie.' : 'Poznat stroj se teď nepovedlo. Najdi cvik podle názvu nebo partie.'}</p>}
            {state.photo && <b>{state.photo.machine || 'Tohle nepoznávám'}</b>}
            {state.photo && <p className="muted small" style={{ marginTop: 3 }}>{matches.length ? state.photo.setup : 'Vyfoť celý stroj z boku, nebo cvik najdi podle názvu.'}</p>}
          </div>
        </div>
      )}
      {matches.length > 0 && (
        <ul className="list" style={{ marginTop: 8 }}>
          {matches.map((m, i) => (
            <li key={m.id}>
              <button className="row" onClick={() => onPick(map[m.id])}>
                <span className="grow"><b>{map[m.id].n}</b><small>{muscleName(map[m.id])}{i === 0 && m.sure >= 70 ? ', nejspíš tenhle' : ''}</small></span>
                <Icon name="plus" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function ExercisePicker({ open, onClose, onPick, env: envInit = 'g', muscle: muscleInit = null, title = 'Přidat cvik', exclude = [] }) {
  const s = useStore()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState(muscleInit)
  const [env, setEnv] = useState(envInit)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ m: 'chest', t: 'w' })

  const close = () => { setQ(''); setCreating(false); setMuscle(muscleInit); setEnv(envInit); onClose() }
  const pick = (ex) => { onPick(ex); close() }
  const used = useMemo(() => new Set(s.sessions.flatMap((x) => (x.items || []).map((i) => i.ex))), [s.sessions])
  const found = searchExercises(map, q.trim() ? { q } : { muscle, env })
    .filter((e) => !exclude.includes(e.id))
    .sort((a, b) => nameHit(b, q) - nameHit(a, q) || used.has(b.id) - used.has(a.id) || byName(a, b))

  return (
    <Sheet open={open} onClose={close} title={creating ? 'Vlastní cvik' : title} full={!creating}
      foot={creating && (
        <div className="btn-row">
          <button className="btn" onClick={() => setCreating(false)}>Zpět</button>
          <button className="btn primary" disabled={!q.trim()} onClick={() => pick({ ...addCustomExercise({ n: q.trim(), ...form }), eq: 'ot', env: 'gho' })}>Uložit cvik</button>
        </div>
      )}>
      {creating ? (
        <>
          <label className="field"><span>Název</span><input className="input" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} /></label>
          <div className="field"><span>Partie</span>
            <div className="chips">{Object.entries(MUSCLES).map(([k, v]) => <button key={k} className="chip" aria-pressed={form.m === k} onClick={() => setForm({ ...form, m: k })}>{v}</button>)}</div>
          </div>
          <div className="field"><span>Co se zapisuje</span>
            <div className="chips">{[['w', 'Váha a opakování'], ['b', 'Jen opakování'], ['t', 'Čas'], ['d', 'Vzdálenost']].map(([k, v]) => <button key={k} className="chip" aria-pressed={form.t === k} onClick={() => setForm({ ...form, t: k })}>{v}</button>)}</div>
          </div>
        </>
      ) : (
        <>
          <div className="search">
            <input className="input" type="search" placeholder="Hledat cvik nebo partii" aria-label="Hledat cvik" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {!q.trim() && (
            <>
              <PhotoFinder env={env} map={map} onPick={pick} />
              <div style={{ margin: '14px 0 10px' }}><Seg label="Prostředí" value={env} onChange={setEnv} options={Object.entries(ENVS).map(([k, v]) => [k, v.name])} /></div>
              <div className="chips scroll">
                <button className="chip" aria-pressed={!muscle} onClick={() => setMuscle(null)}>Vše</button>
                {Object.entries(MUSCLES).map(([k, v]) => <button key={k} className="chip" aria-pressed={muscle === k} onClick={() => setMuscle(muscle === k ? null : k)}>{v}</button>)}
              </div>
            </>
          )}
          <ul className="list" style={{ marginTop: 6 }}>
            {found.map((e) => (
              <li key={e.id}>
                <button className="row" onClick={() => pick(e)}>
                  <span className="grow"><b>{e.n}</b><small>{muscleName(e)}, {EQUIPMENT[e.eq]}{e.en && e.en !== e.n ? `, ${e.en}` : ''}</small></span>
                  <Icon name="plus" />
                </button>
              </li>
            ))}
          </ul>
          {!found.length && <p className="muted" style={{ padding: '18px 0' }}>Tenhle cvik v seznamu není.</p>}
          <button className="btn line wide" style={{ marginTop: 14 }} onClick={() => setCreating(true)}><Icon name="plus" />{q.trim() ? `Založit „${q.trim().slice(0, 28)}“` : 'Založit vlastní cvik'}</button>
        </>
      )}
    </Sheet>
  )
}

export function ExerciseChart({ ex, hist }) {
  const metric = metricOf(ex, hist)
  const unit = metric === 'kg' ? 'kg' : ex.t === 't' ? 's' : ex.t === 'd' ? 'm' : '×'
  return (
    <LineChart
      title={`${ex.n}, vývoj`}
      unit={unit}
      points={hist.map((h) => ({ x: h.start, y: metric === 'kg' ? h.top : h.best.n, label: fmtDateYear(h.date), sub: `${fmtDate(h.date)} ${setText(ex, h.best)}` }))}
    />
  )
}

export function ExerciseInfo({ id, onClose }) {
  const s = useStore()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const ex = id && map[id]
  const hist = useMemo(() => (id ? exerciseHistory(s.sessions, id) : []), [id, s.sessions])
  const pr = hist.length ? personalRecords(s.sessions, map).find((r) => r.ex.id === id) : null
  return (
    <Sheet open={!!ex} onClose={onClose} title={ex?.n}>
      {ex && (
        <>
          <p className="muted">{muscleName(ex)}, {EQUIPMENT[ex.eq]}{ex.en && ex.en !== ex.n ? `, anglicky ${ex.en}` : ''}</p>
          {ex.cue && <div className="hint good" style={{ marginTop: 14 }}><Icon name="info" size={20} /><span>{ex.cue}</span></div>}
          {pr ? (
            <>
              <div className="stats" style={{ margin: '22px 0 16px' }}>
                <div className="stat"><b>{setText(ex, pr.best)}</b><span>rekord, {relativeDay(pr.date)}</span></div>
                <div className="stat"><b>{setText(ex, pr.first)}</b><span>první trénink</span></div>
                <div className="stat"><b>{pr.count}×</b><span>v záznamech</span></div>
              </div>
              <ExerciseChart ex={ex} hist={hist} />
              <ul className="list" style={{ marginTop: 14 }}>
                {hist.slice(-6).reverse().map((h) => (
                  <li key={h.id} className="row" style={{ minHeight: 50 }}><span className="grow">{h.sets.map((x) => setText(ex, x)).join(', ')}</span><span className="end muted small">{fmtDate(h.date)}</span></li>
                ))}
              </ul>
            </>
          ) : <p className="muted" style={{ marginTop: 18 }}>Až cvik poprvé zapíšeš, uvidíš tu rekord a vývoj.</p>}
        </>
      )}
    </Sheet>
  )
}
