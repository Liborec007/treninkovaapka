'use client'
import { useState } from 'react'
import { CARDIO } from '@/lib/cardio.js'
import { addCardio, saveSession, useStore } from '@/lib/store.js'
import { dayKey } from '@/lib/dates.js'
import { num, pace } from '@/lib/format.js'
import { Icon, NumInput, Sheet, toast } from './ui.jsx'

export const cardioDetail = (c) =>
  [`${num(c.min, 0)} min`, c.km ? `${num(c.km)} km` : null, CARDIO[c.type]?.pace ? pace(c.min, c.km) : null, c.hr ? `tep ${c.hr}` : null, c.elev ? `+${num(c.elev)} m` : null]
    .filter(Boolean).map((x) => x.replace(/ /g, '\u00a0')).join(', ') // číslo a jednotka patří na jeden řádek

// init: { type, min, note, name } z plánu nebo rovnou uložený záznam (session)
export function CardioSheet({ open, onClose, init, session }) {
  return (
    <Sheet open={open} onClose={onClose} title={session ? 'Upravit záznam' : 'Zapsat pohyb'}>
      {open && <Form init={session ? { ...session.cardio, note: session.note, date: session.date, name: session.name } : init} session={session} onClose={onClose} />}
    </Sheet>
  )
}

function Form({ init, session, onClose }) {
  const today = dayKey()
  const [f, setF] = useState({ type: init?.type || 'run', min: init?.min ?? null, km: init?.km ?? null, hr: init?.hr ?? null, elev: init?.elev ?? null, note: session ? init.note || '' : '', date: init?.date || today })
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const kind = CARDIO[f.type]
  const { simple } = useStore().settings
  const [more, setMore] = useState(!simple || !!session)
  const save = () => {
    const clean = { type: f.type, min: f.min, km: kind.km ? f.km : null, hr: f.hr, elev: kind.elev ? f.elev : null }
    const name = init?.name && init.type === f.type ? init.name : kind.name
    if (session) saveSession({ ...session, name, date: f.date, dur: Math.round(f.min * 60), cardio: clean, note: f.note, start: f.date === session.date ? session.start : new Date(`${f.date}T12:00:00`).getTime() })
    else addCardio({ ...clean, date: f.date, note: f.note, name, forDate: init?.forDate })
    toast('Uloženo', { icon: 'check' })
    onClose()
  }
  const p = kind.pace ? pace(f.min, f.km) : null
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (f.min) save() }}>
      <div className="chips">
        {Object.entries(CARDIO).map(([k, v]) => <button type="button" key={k} className="chip" aria-pressed={f.type === k} onClick={() => set('type')(k)}><Icon name={v.icon} size={19} />{v.name}</button>)}
      </div>
      {init?.plan && <p className="note" style={{ marginTop: 14 }}>{init.plan}</p>}
      <div className="two">
        <label className="field"><span>Čas</span><span className="input-unit"><NumInput value={f.min} onChange={set('min')} max={1440} placeholder="30" /><i>min</i></span></label>
        {kind.km && <label className="field"><span>Vzdálenost</span><span className="input-unit"><NumInput value={f.km} onChange={set('km')} max={500} placeholder="5" /><i>km</i></span></label>}
        {more && <><label className="field"><span>Průměrný tep</span><span className="input-unit"><NumInput value={f.hr} onChange={set('hr')} max={230} decimals={false} placeholder="nepovinné" /></span></label>
        {kind.elev && <label className="field"><span>Převýšení</span><span className="input-unit"><NumInput value={f.elev} onChange={set('elev')} max={9000} decimals={false} placeholder="nepovinné" /><i>m</i></span></label>}
        <label className="field"><span>Den</span><input className="input" type="date" value={f.date} max={today} onChange={(e) => e.target.value && set('date')(e.target.value)} /></label></>}
      </div>
      {p && <p style={{ marginTop: 14 }}>Tempo <b>{p}</b></p>}
      {!more && <button type="button" className="link" style={{ marginTop: 14 }} onClick={() => setMore(true)}>Byl to jiný den, nebo chceš zapsat víc?</button>}
      {more && <label className="field"><span>Poznámka</span><textarea className="input" maxLength={300} value={f.note} onChange={(e) => set('note')(e.target.value)} /></label>}
      <button className="btn primary wide" style={{ marginTop: 18 }} disabled={!f.min}>Uložit</button>
    </form>
  )
}
