'use client'
import { useMemo, useState } from 'react'
import { ENVS, exerciseMap } from '@/lib/exercises.js'
import { addDays, DAYS_LONG, dow } from '@/lib/dates.js'
import { planAt } from '@/lib/race.js'
import { count } from '@/lib/format.js'
import { buildItem, patchActive, startWorkout, useStore } from '@/lib/store.js'
import { ask, go, Icon, Sheet, useToday } from './ui.jsx'
import { PhotoFinder } from './exercises.jsx'
import { CARDIO } from '@/lib/cardio.js'

const ENV_ICON = { g: 'dumbbell', h: 'home', o: 'tree' }

// Spuštění tréninku hlídá, jestli už jeden neběží
export async function begin(day, idx, active) {
  if (active) {
    const swap = await ask({ title: 'Jeden trénink už běží', text: `Rozdělaný je ${active.name}. Když začneš nový, ten starý se neuloží.`, yes: 'Začít nový', no: 'Pokračovat v rozdělaném', danger: true })
    if (swap === null) return
    if (!swap) return go('trenink')
  }
  startWorkout(day, idx)
  go('trenink')
}

export function StartSheet({ open, onClose, onCardio }) {
  const s = useStore()
  const today = useToday()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const [photo, setPhoto] = useState(false)
  const close = () => { setPhoto(false); onClose() }
  const start = (day, i) => { close(); day.kind === 'cardio' ? onCardio({ ...day.cardio, name: day.name, plan: day.cardio.note }) : begin(day, i, s.active) }
  const order = s.plan ? Array.from({ length: 7 }, (_, k) => { const date = addDays(today, k); const i = dow(date); return [i, planAt(s.plan, date).days[i]] }).filter(([, d]) => d.kind !== 'rest') : []

  const fromPhoto = async (ex) => {
    close()
    const target = ex.t === 't' ? [30, 60] : ex.t === 'd' ? [20, 40] : [8, 12]
    const item = { ex: ex.id, sets: 3, lo: target[0], hi: target[1], kg: ex.kg || 0 }
    if (s.active) patchActive((a) => { a.items.push(buildItem(item)); a.focus = a.items.length - 1 })
    else startWorkout({ name: 'Volný trénink', env: 'g', items: [item] })
    go('trenink')
  }

  return (
    <Sheet open={open} onClose={close} title={photo ? 'Co je to za stroj?' : 'Kde dnes trénuješ?'}>
      {photo ? (
        <>
          <p className="muted" style={{ marginBottom: 14 }}>Vyfoť celý stroj. Appka navrhne cvik a rovnou ho přidá do tréninku.</p>
          <PhotoFinder env="g" map={map} onPick={fromPhoto} big />
        </>
      ) : (
        <>
          {order.length > 0 && (
            <>
              <h3 className="legend">Podle plánu</h3>
              <ul className="list">
                {order.map(([i, d]) => {
                  return (
                    <li key={i}>
                      <button className="row" onClick={() => start(d, i)}>
                        <span className={`badge-icon ${d.kind === 'cardio' ? 'blue' : 'ok'}`}><Icon name={d.kind === 'cardio' ? CARDIO[d.cardio.type]?.icon || 'run' : 'dumbbell'} /></span>
                        <span className="grow"><b>{d.name}</b><small>{i === dow(today) ? 'dnes' : DAYS_LONG[i]}, {d.kind === 'cardio' ? `${d.cardio.min} min` : count(d.items.length, 'cvik', 'cviky', 'cviků')}</small></span>
                        <Icon name="right" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          <h3 className="legend" style={{ marginTop: order.length ? 22 : 0 }}>Bez plánu</h3>
          <ul className="list">
            {Object.entries(ENVS).map(([k, v]) => (
              <li key={k}>
                <button className="row" onClick={() => { close(); begin({ name: `Volný trénink`, env: k, items: [] }, null, s.active) }}>
                  <span className="badge-icon"><Icon name={ENV_ICON[k]} /></span>
                  <span className="grow"><b>{v.name}</b><small>{v.desc}</small></span>
                  <Icon name="right" />
                </button>
              </li>
            ))}
            <li>
              <button className="row" onClick={() => { close(); onCardio({}) }}>
                <span className="badge-icon"><Icon name="run" /></span>
                <span className="grow"><b>Běh a kardio</b><small>Zapsat běh, chůzi, kolo, plavání</small></span>
                <Icon name="right" />
              </button>
            </li>
            <li>
              <button className="row" onClick={() => setPhoto(true)}>
                <span className="badge-icon ai"><Icon name="camera" /></span>
                <span className="grow"><b>Vyfotit stroj</b><small>Nevíš, co se na něm cvičí? Appka to pozná</small></span>
                <Icon name="right" />
              </button>
            </li>
          </ul>
        </>
      )}
    </Sheet>
  )
}
