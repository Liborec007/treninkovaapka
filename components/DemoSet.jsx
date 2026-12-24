'use client'
import { useMemo, useState } from 'react'
import { addDays, dayKey } from '@/lib/dates.js'
import { suggest } from '@/lib/engine.js'
import { EX } from '@/lib/exercises.js'
import { num } from '@/lib/format.js'
import { Icon, Ramp, Stepper } from './ui.jsx'
import styles from './landing.module.css'

const ex = EX.bench
const target = { sets: 3, lo: 6, hi: 8 }
const entry = (date, sets) => ({ date, sets, top: Math.max(...sets.map((s) => s.kg)), lo: target.lo, hi: target.hi })

// Ukázka na úvodní stránce počítá stejným kódem jako appka
export default function DemoSet() {
  const today = useMemo(() => dayKey(), [])
  const last = useMemo(() => entry(addDays(today, -7), [8, 8, 8].map((n) => ({ kg: 57.5, n }))), [today])
  const now = useMemo(() => suggest(ex, target, [last], { today }), [last, today])
  const [sets, setSets] = useState([])
  const [kg, setKg] = useState(now.kg)
  const [n, setN] = useState(target.hi)
  const done = sets.length === target.sets
  const next = done ? suggest(ex, target, [last, entry(today, sets)], { today: addDays(today, 7) }) : null

  return (
    <div className={styles.demo}>
      <div className={styles.demoHead}>
        <div><p>Zkus si to</p><h2>{ex.n}</h2></div>
        <Ramp total={3} done={sets.length} from={45} style={{ width: 74, height: 46 }} />
      </div>
      <p className={styles.advice} key={sets.length === 3 ? 'next' : 'now'}>{done ? <><b>Příští týden</b> {next.text}</> : <><b>Dnes</b> {now.text}</>}</p>
      {!done && (
        <div className={styles.steps}>
          <Stepper label="Váha (kg)" value={kg} step={2.5} max={300} onChange={setKg} />
          <Stepper label="Opakování" value={n} step={1} min={1} max={30} decimals={false} onChange={setN} />
        </div>
      )}
      {sets.length > 0 && <ol className={styles.sets}>{sets.map((s, i) => <li key={i}><Icon name="check" size={18} />{num(s.kg)} kg × {s.n}</li>)}</ol>}
      {done ? (
        <button className="btn wide" onClick={() => setSets([])}>Zkusit znovu s jinými čísly</button>
      ) : (
        <button className="btn primary wide" onClick={() => setSets([...sets, { kg: Number(kg) || 0, n: Number(n) || 1 }])}><Icon name="check" />Série {sets.length + 1} hotová</button>
      )}
    </div>
  )
}
