'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { exerciseMap, fallbackExercise, targetOf } from '@/lib/exercises.js'
import { bestSet, exerciseHistory } from '@/lib/engine.js'
import { clock, countdown } from '@/lib/dates.js'
import { count, num, setText, targetText, tie } from '@/lib/format.js'
import { buzz, native } from '@/lib/native.js'
import { plannedNext } from '@/lib/race.js'
import { buildItem, discardWorkout, finishWorkout, patchActive, useStore } from '@/lib/store.js'
import { ask, go, Icon, Ramp, rampColor, Sheet, Stepper, toast, useNow } from './ui.jsx'
import { ExerciseInfo, ExercisePicker, PhotoFinder } from './exercises.jsx'

export const doneCount = (it) => it.sets.filter((x) => x.done).length
export const HINT_ICON = { up: 'arrowUp', variant: 'arrowUp', down: 'arrowDown', back: 'arrowDown', ease: 'arrowDown', good: 'check' }
const isDone = (it) => it.sets.every((x) => x.done)

// Cviky ve stejné superserii, které jdou hned po sobě
function groupOf(items, i) {
  const ss = items[i].ss
  if (!ss) return [i]
  let a = i
  let b = i
  while (items[a - 1]?.ss === ss) a--
  while (items[b + 1]?.ss === ss) b++
  return Array.from({ length: b - a + 1 }, (_, k) => a + k)
}

// Kam dál po odškrtnutí série a jestli se odpočívá
export function nextStep(items, i, restDefault) {
  const group = groupOf(items, i)
  if (group.length > 1) {
    const at = group.indexOf(i)
    const after = [...group.slice(at + 1), ...group.slice(0, at)]
    const partner = after.find((k) => !isDone(items[k]) && doneCount(items[k]) < doneCount(items[i]))
    if (partner !== undefined) return { focus: partner, rest: 0 }
  }
  const rest = items[group.at(-1)].rest ?? restDefault
  const inGroup = group.filter((k) => !isDone(items[k])).sort((a, b) => doneCount(items[a]) - doneCount(items[b]) || a - b)[0]
  if (inGroup !== undefined) return { focus: inGroup, rest }
  const n = items.length
  for (let k = 1; k <= n; k++) {
    const j = (group.at(-1) + k) % n
    if (!isDone(items[j])) return { focus: j, rest }
  }
  return { focus: i, rest: 0 }
}

let audio = null
export const unlockAudio = () => {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)()
    if (audio.state === 'suspended') audio.resume()
  } catch {}
}
export function beep() {
  if (!audio) return
  ;[0, 0.22, 0.44].forEach((t, i) => {
    const o = audio.createOscillator()
    const g = audio.createGain()
    o.frequency.value = i === 2 ? 1175 : 880
    g.gain.setValueAtTime(0.0001, audio.currentTime + t)
    g.gain.exponentialRampToValueAtTime(0.35, audio.currentTime + t + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18)
    o.connect(g).connect(audio.destination)
    o.start(audio.currentTime + t)
    o.stop(audio.currentTime + t + 0.2)
  })
}

export function RestDock({ active, settings, label }) {
  const now = useNow(250)
  const left = Math.ceil((active.restEnd - now) / 1000)
  const over = left <= 0
  const rang = useRef(false)
  useEffect(() => { rang.current = false }, [active.restEnd])
  useEffect(() => {
    if (!over || rang.current) return
    rang.current = true
    // Signál jen když pauza skončila teď, ne při návratu do appky po delší době
    if (Date.now() - active.restEnd < 3000) {
      if (settings.sound) beep()
      if (settings.vibrate) buzz('end')
    }
    const t = setTimeout(() => patchActive((a) => { a.restEnd = null }), 6000)
    return () => clearTimeout(t)
  }, [over, active.restEnd, settings.sound, settings.vibrate])
  const shift = (sec) => patchActive((a) => { a.restEnd += sec * 1000; a.restTotal = Math.max(5, a.restTotal + sec) })
  const end = () => patchActive((a) => { a.restEnd = null })
  return (
    <div className={`dock ${over ? 'over' : ''}`} role="timer" aria-label="Pauza">
      <p className="then">{label}</p>
      <div className="meter"><i style={{ width: `${Math.min(100, Math.max(0, (left / active.restTotal) * 100))}%` }} /></div>
      <div>
        {over ? <span className="grow">Pauza skončila</span> : (
          <>
            <span className="num">{countdown(left)}</span>
            <button className="icon-btn" onClick={() => shift(-15)} aria-label="Zkrátit pauzu o 15 sekund" style={{ fontWeight: 700 }}>−15</button>
            <button className="icon-btn" onClick={() => shift(15)} aria-label="Prodloužit pauzu o 15 sekund" style={{ fontWeight: 700 }}>+15</button>
          </>
        )}
        <button className={`btn s ${over ? '' : 'line'}`} onClick={end}>{over ? 'Jdeme na to' : 'Přeskočit'}</button>
      </div>
    </div>
  )
}

function FocusCard({ item, index, ex, map, settings, onMenu, onDone, onSwap }) {
  const firstOpen = item.sets.findIndex((x) => !x.done)
  const [picked, setPicked] = useState(null)
  useEffect(() => setPicked(null), [firstOpen, item.uid])
  // Vybraná série mohla mezitím zmizet (Ubrat poslední sérii)
  const j = item.sets[picked] ? picked : firstOpen === -1 ? item.sets.length - 1 : firstOpen
  const set = item.sets[j]
  const edit = (k, v) => patchActive((a) => { a.items[index].sets[j][k] = v })
  const kgStep = ex.eq === 'db' ? (set.kg < 10 ? 1 : 2) : ex.eq === 'kb' ? 4 : 2.5
  const showKg = ex.t === 'w' || ex.load || ex.add || item.sets.some((x) => x.kg > 0) || item.prev.some((x) => x.kg > 0)
  const unit = ex.t === 't' ? 'sekundy' : ex.t === 'd' ? 'metry' : 'opakování'
  const next = item.hint.next && map[item.hint.next]

  // Stopky u cviků na čas: naměřený čas se rovnou zapíše
  const [since, setSince] = useState(null)
  const now = useNow(200, !!since)
  const secs = since ? Math.max(0, Math.floor((now - since) / 1000)) : 0
  const target = Number(set.n) || 0
  useEffect(() => setSince(null), [j, item.uid])
  useEffect(() => { if (since && target && secs === target) { if (settings.sound) beep(); if (settings.vibrate) buzz('end') } }, [secs])

  return (
    <section className="xcard" id="aktualni">
      <div className="head">
        <div>
          <h2>{ex.n}</h2>
          <p className="sub">{targetText(ex, item)}{item.ss ? ', superserie' : ''}</p>
        </div>
        <button className="icon-btn" onClick={onMenu} aria-label={`Možnosti: ${ex.n}`}><Icon name="more" /></button>
      </div>
      <div className={`hint ${item.hint.dir}`}>
        <Icon name={HINT_ICON[item.hint.dir] || 'info'} size={20} />
        <span>{tie(item.hint.text)}{next && doneCount(item) === 0 && <><br /><button className="link" style={{ color: 'inherit', textDecoration: 'underline', margin: 0, padding: '6px 0 0' }} onClick={() => onSwap(next)}>Vyměnit za {next.n}</button></>}</span>
      </div>
      <div className="sets">
        {item.sets.map((x, k) => (
          <button key={k} className={x.done ? 'done' : k === j ? 'cur' : ''} onClick={() => setPicked(k)} aria-label={`Série ${k + 1}, ${setText(ex, x)}${x.done ? ', hotovo' : ''}`}>
            <i style={{ height: `${46 + 54 * (item.sets.length === 1 ? 1 : k / (item.sets.length - 1))}%`, background: x.done ? rampColor(k, item.sets.length) : undefined, outline: x.done && k === picked ? '2px solid var(--t1)' : 'none', outlineOffset: 2 }} />
            <span>{x.done ? (x.kg > 0 && ex.t === 'w' ? `${num(x.kg)}×${x.n}` : num(x.n)) : k + 1}</span>
          </button>
        ))}
      </div>
      {since ? (
        <div className="entry one"><div className="step" role="timer"><label>{target ? `cíl ${target} s` : 'sekundy'}</label><div><b className="ticking">{secs}</b></div></div></div>
      ) : (
      <div className={`entry ${showKg ? '' : 'one'}`}>
        {showKg && <Stepper label={ex.t === 'b' ? 'závaží (kg)' : 'kg'} value={set.kg} step={kgStep} max={500} onChange={(v) => edit('kg', v)} />}
        <Stepper label={unit} value={set.n} step={ex.t === 't' || ex.t === 'd' ? 5 : 1} max={999} decimals={false} onChange={(v) => edit('n', v)} />
      </div>
      )}
      {set.done ? (
        <div className="btn-row">
          <button className="btn" onClick={() => { patchActive((a) => { a.items[index].sets[j].done = false; delete a.items[index].sets[j].doneAt }); setPicked(null) }}>Vrátit sérii</button>
          <button className="btn" disabled={!set.n} onClick={() => setPicked(null)}>{firstOpen === -1 ? 'Hotovo' : 'Uložit změnu'}</button>
        </div>
      ) : since ? (
        <button className="btn primary wide" onClick={() => { setSince(null); onDone(j, { n: Math.max(1, secs) }) }}><Icon name="check" />Stop a zapsat</button>
      ) : ex.t === 't' ? (
        <>
          <button className="btn primary wide" onClick={() => { unlockAudio(); setSince(Date.now()) }}><Icon name="timer" />Spustit čas</button>
          <button className="btn wide" style={{ marginTop: 8 }} disabled={!set.n} onClick={() => onDone(j)}>Série {j + 1} hotová</button>
        </>
      ) : (
        <button className="btn primary wide" disabled={!set.n} onClick={() => onDone(j)}><Icon name="check" />Série {j + 1} hotová</button>
      )}
      {item.prev.length > 0 && <p className="last">Minule {item.prev.map((x) => setText(ex, x)).join(', ')}</p>}
    </section>
  )
}

// Displej zůstane při tréninku rozsvícený
export function useAwake(on) {
  useEffect(() => {
    if (!on) return
    if (native()) { native().awake(true); return () => native().awake(false) }
    if (!navigator.wakeLock) return
    let lock = null
    let off = false
    const get = () => document.visibilityState === 'visible' && navigator.wakeLock.request('screen').then((l) => (off ? l.release() : (lock = l))).catch(() => {})
    get()
    document.addEventListener('visibilitychange', get)
    return () => { off = true; document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}) }
  }, [on])
}

export const isRecord = (ex, set, past, today = []) => {
  if (!past.length) return false
  const best = bestSet([...past.map((h) => h.best), ...today])
  return set.kg > (best.kg || 0) || (set.kg === (best.kg || 0) && set.n > best.n && ex.t !== 'w')
}

export default function Workout() {
  const s = useStore()
  const a = s.active
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const now = useNow(1000, !!a)
  const [menu, setMenu] = useState(null)
  const [info, setInfo] = useState(null)
  const [adding, setAdding] = useState(false)
  const [swapping, setSwapping] = useState(null)
  const mounted = useRef(false)

  useAwake(s.settings.awake)

  const focusUid = a?.items[a.focus]?.uid
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }
    document.getElementById('aktualni')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [focusUid])

  useEffect(() => { if (!a) go('') }, [a])
  // Cvik ze zjednodušeného zápisu ještě nemá žádnou sérii, tady se jedna nabídne
  const bare = a?.items.some((it) => !it.sets.length)
  useEffect(() => { if (bare) patchActive((d) => { for (const it of d.items) if (!it.sets.length) it.sets.push({ kg: it.hint.kg || 0, n: it.hint.n || it.hi, done: false }) }) }, [bare])
  if (!a || bare) return null

  const exOf = (id) => map[id] || fallbackExercise(id)
  const total = a.items.reduce((n, it) => n + it.sets.length, 0)
  const done = a.items.reduce((n, it) => n + doneCount(it), 0)
  const all = total > 0 && done === total
  const elapsed = (now - a.start) / 1000

  const complete = (i, j, measured) => {
    unlockAudio()
    const it = a.items[i]
    const ex = exOf(it.ex)
    const set = { ...it.sets[j], ...measured }
    const past = exerciseHistory(s.sessions, it.ex)
    const record = isRecord(ex, set, past, it.sets.filter((x) => x.done))
    patchActive((d) => {
      const x = Object.assign(d.items[i].sets[j], measured, { done: true, doneAt: Date.now() })
      // Další série začíná na tom, co šlo teď. U stopek zůstává původní cíl.
      for (const y of d.items[i].sets.slice(j + 1)) if (!y.done) { y.kg = x.kg; if (!measured) y.n = x.n }
      const step = nextStep(d.items, i, s.settings.rest)
      d.focus = step.focus
      d.restTotal = step.rest
      d.restEnd = step.rest > 0 ? Date.now() + step.rest * 1000 : null
    })
    if (s.settings.vibrate) buzz('tap')
    if (record) toast(`Nový rekord: ${setText(ex, set)}`, { kind: 'record', icon: 'trophy' })
  }

  const addExercise = (ex) => {
    const inPlan = plannedNext(s.plan)[ex.id]
    const [sets, lo, hi] = targetOf(ex)
    const item = buildItem(inPlan ? { ...inPlan, ss: null } : { ex: ex.id, sets, lo, hi, kg: ex.kg || 0 })
    patchActive((d) => { d.items.push(item); d.focus = d.items.length - 1 })
  }
  const swapExercise = (i, ex) => {
    const old = a.items[i]
    const same = exOf(old.ex).t === ex.t
    const [sets, lo, hi] = targetOf(ex)
    const kept = doneCount(old)
    const item = buildItem({ ex: ex.id, sets: kept ? Math.max(1, old.sets.length - kept) : old.sets.length || sets, lo: same ? old.lo : lo, hi: same ? old.hi : hi, rest: old.rest, ss: old.ss, kg: ex.kg || 0 })
    patchActive((d) => {
      if (!kept) { d.items[i] = item; d.focus = i; return }
      // Odškrtnuté série původního cviku v tréninku zůstanou, nový cvik jde za něj
      d.items[i].sets = d.items[i].sets.filter((x) => x.done)
      d.items.splice(i + 1, 0, item)
      d.focus = i + 1
    })
  }
  const removeExercise = async (i) => {
    const n = doneCount(a.items[i])
    if (n && !(await ask({ title: `Odebrat ${exOf(a.items[i].ex).n}?`, text: n === 1 ? 'Odškrtnutá série se neuloží.' : 'Odškrtnuté série se neuloží.', yes: 'Odebrat', danger: true }))) return
    patchActive((d) => { d.items.splice(i, 1); d.focus = Math.max(0, Math.min(d.focus - (i < d.focus ? 1 : 0), d.items.length - 1)) })
  }
  const finish = async () => {
    if (!done) {
      if (await ask({ title: 'Ukončit bez uložení?', text: 'Zatím není odškrtnutá žádná série, takže není co uložit.', yes: 'Zahodit trénink', danger: true })) { discardWorkout(); go('') }
      return
    }
    if (done < total) {
      const left = total - done
      if (!(await ask({ title: 'Ukončit trénink?', text: `${left === 1 ? 'Zbývá' : left < 5 ? 'Zbývají' : 'Zbývá'} ${count(left, 'série', 'série', 'sérií')}. Uloží se jen to, co je odškrtnuté.`, yes: 'Ukončit a uložit' }))) return
    }
    const id = finishWorkout()
    if (id) go(`souhrn/${id}`)
  }
  const discard = async () => {
    if (await ask({ title: 'Zahodit celý trénink?', text: 'Odškrtnuté série se neuloží.', yes: 'Zahodit', danger: true })) { discardWorkout(); go('') }
  }

  const m = menu !== null ? a.items[menu] : null
  const act = (fn) => () => { const i = menu; setMenu(null); fn(i) }
  const move = (d) => (i) => patchActive((x) => { const [it] = x.items.splice(i, 1); x.items.splice(i + d, 0, it); if (x.focus === i) x.focus = i + d; else if (x.focus === i + d) x.focus = i })
  const cur = a.items[a.focus]
  const restLabel = cur && !all ? `Potom ${exOf(cur.ex).n}, série ${Math.min(doneCount(cur) + 1, cur.sets.length)}` : ''

  return (
    <main className="screen bare" style={{ paddingBottom: 150 }}>
      <div className="wtop">
        <div className="bar">
          <button className="icon-btn" onClick={() => go('')} aria-label="Zpět, trénink poběží dál"><Icon name="left" /></button>
          <div><b>{a.name}</b><span className="num">{clock(elapsed)}</span></div>
          <button className={`btn s ${all ? 'primary' : ''}`} onClick={finish}>Ukončit</button>
        </div>
        {a.items.length > 0 && (
          <div className="seglines" role="img" aria-label={`Hotovo ${done} z ${count(total, 'série', 'sérií', 'sérií')}`}>
            {a.items.map((it) => <i key={it.uid}><u style={{ width: `${(doneCount(it) / it.sets.length) * 100}%` }} /></i>)}
          </div>
        )}
      </div>

      {!a.items.length && (
        <div className="empty" style={{ marginTop: 20 }}>
          <b>Čím začneš?</b>Vyber cvik ze seznamu, nebo vyfoť stroj, u kterého stojíš.
          <button className="btn primary wide" onClick={() => setAdding(true)}><Icon name="plus" />Vybrat cvik</button>
          <div style={{ marginTop: 10, textAlign: 'left' }}><PhotoFinder env={a.env} map={map} onPick={addExercise} big /></div>
        </div>
      )}

      {a.items.map((it, i) => {
        const ex = exOf(it.ex)
        const group = it.ss ? groupOf(a.items, i) : null
        const ss = group?.length > 1 ? `ss ${i === group[0] ? 'first' : ''} ${i === group.at(-1) ? 'last' : ''}` : ''
        return (
          <div key={it.uid} className={ss}>
            {i === a.focus ? (
              <FocusCard item={it} index={i} ex={ex} map={map} settings={s.settings} onMenu={() => setMenu(i)} onDone={(j, measured) => complete(i, j, measured)} onSwap={(next) => swapExercise(i, next)} />
            ) : (
              <button className={`xrow ${isDone(it) ? 'done' : ''}`} onClick={() => patchActive((d) => { d.focus = i })}>
                <Ramp total={it.sets.length} done={doneCount(it)} from={35} />
                <span className="grow"><b>{ex.n}</b><small>{isDone(it) ? it.sets.map((x) => setText(ex, x)).join(', ') : `${targetText(ex, it)}${it.sets[0].kg > 0 ? `, ${num(it.sets[0].kg)} kg` : ''}`}</small></span>
                {isDone(it) && <Icon name="check" style={{ color: 'var(--acc-t)', flex: 'none' }} />}
              </button>
            )}
          </div>
        )
      })}

      {a.items.length > 0 && (
        <>
          {all && <button className="btn primary wide" style={{ marginTop: 18, minHeight: 60, fontSize: 18 }} onClick={finish}>Ukončit a uložit trénink</button>}
          <button className="btn line wide" style={{ marginTop: 14 }} onClick={() => setAdding(true)}><Icon name="plus" />Přidat cvik</button>
        </>
      )}
      <button className="btn wide" style={{ marginTop: 10, background: 'none', color: 'var(--t2)' }} onClick={discard}>Zahodit trénink</button>

      {a.restEnd && <RestDock active={a} settings={s.settings} label={restLabel} />}

      <Sheet open={menu !== null && !!m} onClose={() => setMenu(null)} title={m ? exOf(m.ex).n : ''}>
        {m && (
          <ul className="list">
            <li><button className="row" onClick={act((i) => setInfo(a.items[i].ex))}><Icon name="info" /><span className="grow">Technika a historie</span></button></li>
            <li><button className="row" onClick={act((i) => setSwapping(i))}><Icon name="swap" /><span className="grow">Vyměnit za jiný cvik</span></button></li>
            <li><button className="row" onClick={act((i) => patchActive((d) => { const l = d.items[i].sets.at(-1); d.items[i].sets.push({ kg: l.kg, n: l.n, done: false }) }))}><Icon name="plus" /><span className="grow">Přidat sérii</span></button></li>
            {m.sets.length > 1 && !m.sets.at(-1).done && <li><button className="row" onClick={act((i) => patchActive((d) => { d.items[i].sets.pop() }))}><Icon name="minus" /><span className="grow">Ubrat poslední sérii</span></button></li>}
            {menu > 0 && <li><button className="row" onClick={act(move(-1))}><Icon name="arrowUp" /><span className="grow">Posunout výš</span></button></li>}
            {menu < a.items.length - 1 && <li><button className="row" onClick={act(move(1))}><Icon name="arrowDown" /><span className="grow">Posunout níž</span></button></li>}
            <li><button className="row" style={{ color: 'var(--bad)' }} onClick={act(removeExercise)}><Icon name="trash" /><span className="grow">Odebrat z tréninku</span></button></li>
          </ul>
        )}
      </Sheet>
      <ExerciseInfo id={info} onClose={() => setInfo(null)} />
      {adding && <ExercisePicker open onClose={() => setAdding(false)} env={a.env} onPick={addExercise} />}
      {swapping !== null && a.items[swapping] && (
        <ExercisePicker open onClose={() => setSwapping(null)} env={a.env} muscle={exOf(a.items[swapping].ex).m} title="Vyměnit cvik" exclude={[a.items[swapping].ex]} onPick={(ex) => swapExercise(swapping, ex)} />
      )}
    </main>
  )
}
