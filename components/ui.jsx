'use client'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { dayKey } from '@/lib/dates.js'
import { clamp, num, parseNum } from '@/lib/format.js'

const ICONS = {
  home: 'M3 10.8 12 3.5l9 7.3V20a1 1 0 0 1-1 1h-5v-6.5H9V21H4a1 1 0 0 1-1-1z',
  plan: 'M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1zM4 10.5h16M8 3v4.5M16 3v4.5',
  bars: 'M4.5 20.5v-5M9.5 20.5v-8.5M14.5 20.5V8M19.5 20.5v-17',
  user: 'M12 12.5a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zM4 21c.4-3.7 3.7-5.7 8-5.7s7.6 2 8 5.7',
  dumbbell: 'M9.2 12h5.6M6.6 5.6h2.6v12.8H6.6zM14.8 5.6h2.6v12.8h-2.6zM3.6 8.8h3v6.4h-3zM17.4 8.8h3v6.4h-3z',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', check: 'M4.5 12.8l5 5L19.5 7', x: 'M6 6l12 12M18 6L6 18',
  left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', up: 'M5 15l7-7 7 7',
  more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  swap: 'M7.5 4.5 4 8l3.5 3.5M4 8h14M16.5 12.5 20 16l-3.5 3.5M20 16H6',
  trash: 'M4.5 7h15M9 7V4.5h6V7M6.5 7l.8 13h9.4l.8-13M10.3 11v5.5M13.7 11v5.5',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5.5M12 7.7h.01',
  arrowUp: 'M12 19.5V5M6 11l6-6 6 6', arrowDown: 'M12 4.5V19M6 13l6 6 6-6',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4.2l2.7 1.8M9.5 2.5h5',
  run: 'M14.5 4.6h.01M6.5 20.5l3.2-4.3.9-4.4M10.6 11.8l3.6 3.3-.8 5.4M6 11.5l2.7-3.2 4.6-.6 2.4 3.2 3.3.5',
  walk: 'M12.5 4.6h.01M9 20.5l2.2-6 .6-6.2 3 3 2.7.9M11.2 14.5l3.3 2.3.8 3.7M11.8 8.3 8.3 9.7 7.5 13',
  bike: 'M5.7 18.7a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8zM18.3 18.7a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8zM5.7 15.3 9.5 9h5.8l3 6.3M9.5 9l3.3 6.3H5.7M8 6.5h2.5M15.3 9l-.8-3h2.3',
  swim: 'M2.5 17.5c1.6 0 1.6 1.3 3.2 1.3s1.6-1.3 3.2-1.3 1.6 1.3 3.1 1.3 1.6-1.3 3.2-1.3 1.6 1.3 3.2 1.3 1.5-1.3 3.1-1.3M4 14l5.5-3.7L7.3 7.5l5-1.8 4.7 7M18 8.7h.01',
  stretch: 'M12 4.6h.01M4 9.5l8-1.3 8 1.3M12 8.2V14M12 14l-4.5 6.5M12 14l4.5 6.5',
  bolt: 'M13 2.5 4.5 14H12l-1 7.5L19.5 10H12z',
  tree: 'M12 21.5V13M12 17.5c-4 0-7.5-1.8-7.5-5.3 0-2.2 1.7-3.4 2.4-3.7C7 5 9 2.8 12 2.8s5 2.2 5.1 5.7c.7.3 2.4 1.5 2.4 3.7 0 3.5-3.5 5.3-7.5 5.3z',
  spark: 'M11 3.5l1.9 5.6 5.6 1.9-5.6 1.9L11 18.5l-1.9-5.6L3.5 11l5.6-1.9zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z',
  camera: 'M4 8h3.3L9 5.5h6L16.7 8H20a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4z',
  cloud: 'M7 18.5a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9a4.8 4.8 0 0 1-.5 9.5z',
  download: 'M12 4v11M7 10.5l5 5 5-5M4.5 20h15', upload: 'M12 15.5v-11M7 9l5-5 5 5M4.5 20h15',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  moon: 'M20 14.2A8.3 8.3 0 0 1 9.8 4 8.3 8.3 0 1 0 20 14.2z',
  trophy: 'M8 4h8v5.5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.4 4.6 3.7 4.9M16 6h3.5c0 3-1.4 4.6-3.7 4.9M12 13.5V17M8.5 20.5h7M10 17h4v3.5h-4z',
  flame: 'M12 21.5c4 0 6.8-2.7 6.8-6.6 0-4.7-3.9-6.3-4.3-10.9-2.2.9-3.9 3-3.9 5.7-.9-.4-1.5-1.2-1.6-2.3C6.7 9 5.2 11.7 5.2 14.9c0 3.9 2.8 6.6 6.8 6.6z',
  edit: 'M4 20h4L19.3 8.7l-4-4L4 16zM13 7l4 4',
  copy: 'M8.5 8.5H20V20H8.5zM15.5 8.5V4H4v11.5h4.5',
  search: 'M10.8 17.6a6.8 6.8 0 1 0 0-13.6 6.8 6.8 0 0 0 0 13.6zM15.8 15.8l4.7 4.7',
  share: 'M12 15V3.5M7.8 7.5 12 3.3l4.2 4.2M7 11H5v9.5h14V11h-2',
  scale: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM7.5 9.7a5.8 5.8 0 0 1 9 0l-2.7 2.3h-3.6z',
  phone: 'M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.7h2',
  exit: 'M14 4.5H5.5v15H14M10.5 12H20M16.5 8l4 4-4 4',
  lock: 'M6 10.5h12v9.5H6zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5',
}
export const Icon = ({ name, size = 22, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'more' ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    <path d={ICONS[name]} />
  </svg>
)

const RAMP = ['var(--r1)', 'var(--r2)', 'var(--r3)', 'var(--r4)', 'var(--r5)']
export const rampColor = (i, n) => RAMP[n <= 1 ? 4 : Math.round((i / (n - 1)) * 4)]

// Sloupce z loga: rostou zleva doprava a vybarvují se podle toho, kolik je hotovo
export const Ramp = ({ total, done = 0, from = 30, className = '', ...p }) => (
  <div className={`ramp ${className}`} aria-hidden="true" {...p}>
    {Array.from({ length: total }, (_, i) => (
      <i key={i} style={{ height: `${total === 1 ? 100 : from + ((100 - from) * i) / (total - 1)}%`, background: i < done ? rampColor(i, total) : undefined, animationDelay: `${i * 70}ms` }} />
    ))}
  </div>
)

export const Mark = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <g>
      <rect x="4" y="31" width="6.4" height="12" rx="1.8" fill="var(--r1)" />
      <rect x="12.4" y="25" width="6.4" height="18" rx="1.8" fill="var(--r2)" />
      <rect x="20.8" y="18" width="6.4" height="25" rx="1.8" fill="var(--r3)" />
      <rect x="29.2" y="11" width="6.4" height="32" rx="1.8" fill="var(--r4)" />
      <rect x="37.6" y="3" width="6.4" height="40" rx="1.8" fill="var(--r5)" />
    </g>
  </svg>
)
export const Logo = ({ href = '#/' }) => (
  <a href={href} className="logo">
    <Mark />
    <span>Trénink<em>ová</em>Appka</span>
  </a>
)

// ---- Okna ----

export function Sheet({ open, onClose, title, children, foot, full }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) {
      d.showModal()
      d.focus({ preventScroll: true }) // jinak by se na iPhonu orámoval křížek
    }
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      className="sheet"
      tabIndex={-1}
      aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onPointerDown={(e) => { if (e.target === ref.current) onClose() }}
    >
      {open && (
        <>
          <header>
            <h2 id={id}>{title}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Zavřít"><Icon name="x" /></button>
          </header>
          <div className={`body ${full ? 'full' : ''}`}>{children}</div>
          {foot && <div className="foot">{foot}</div>}
        </>
      )}
    </dialog>
  )
}

const bus = () => {
  let value = null
  const subs = new Set()
  return {
    set: (v) => { value = v; subs.forEach((f) => f()) },
    get: () => value,
    use: () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => value, () => null),
  }
}
const askBus = bus()
const toastBus = bus()
let toastTimer

export const ask = (q) => new Promise((resolve) => askBus.set({ ...q, resolve }))
export const toast = (text, opts = {}) => {
  clearTimeout(toastTimer)
  toastBus.set({ text, ...opts, id: Date.now() })
  toastTimer = setTimeout(() => toastBus.set(null), opts.ms || 3500)
}

export function Hosts() {
  const q = askBus.use()
  const t = toastBus.use()
  const answer = (v) => { askBus.set(null); q.resolve(v) }
  return (
    <>
      <Sheet open={!!q} onClose={() => answer(null)} title={q?.title}>
        {q && (
          <>
            {q.text && <p className="muted">{q.text}</p>}
            <div className="btn-row" style={{ flexDirection: 'column' }}>
              <button className={`btn wide ${q.danger ? 'danger' : 'primary'}`} style={{ flex: 'none' }} onClick={() => answer(true)}>{q.yes}</button>
              <button className="btn wide" style={{ flex: 'none' }} onClick={() => answer(false)}>{q.no || 'Zpět'}</button>
            </div>
          </>
        )}
      </Sheet>
      <div className="toasts" role="status">
        {t && (
          <div className={`toast ${t.kind || ''}`} key={t.id}>
            {t.icon && <Icon name={t.icon} size={20} />}
            <span>{t.text}</span>
            {t.action && <button onClick={() => { toastBus.set(null); t.onAction() }}>{t.action}</button>}
          </div>
        )}
      </div>
    </>
  )
}

// ---- Ovládací prvky ----

export const Seg = ({ value, options, onChange, label }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map(([v, text]) => (
      <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
    ))}
  </div>
)

export const Toggle = ({ checked, onChange, children }) => (
  <button type="button" className="toggle" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
    <span>{children}</span>
    <i />
  </button>
)

// Číselné pole, které bere čárku i tečku a nepřepisuje, co člověk zrovna píše
export function NumInput({ value, onChange, min = 0, max = 9999, decimals = true, className = 'input', ...p }) {
  const [draft, setDraft] = useState(null)
  const shown = draft ?? (value === null || value === undefined || value === '' ? '' : num(value).replace(/\s/g, ''))
  return (
    <input
      {...p}
      className={className}
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={shown}
      onFocus={(e) => { setDraft(shown); const el = e.target; requestAnimationFrame(() => el.select()) }}
      onChange={(e) => {
        const text = e.target.value.replace(decimals ? /[^\d.,]/g : /\D/g, '').slice(0, 7)
        setDraft(text)
        const v = parseNum(text)
        onChange(v === null ? null : clamp(decimals ? v : Math.round(v), min, max))
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => e.key === 'Enter' && e.target.blur()}
    />
  )
}

// blank = pole může zůstat prázdné, dokud člověk nenapíše číslo
export function Stepper({ label, value, step, onChange, min = 0, max = 999, decimals = true, blank = false, start = step }) {
  const v = Number(value) || 0
  const empty = blank && (value === null || value === undefined)
  const move = (dir) => {
    if (empty) return onChange(start)
    const next = dir > 0 ? Math.floor(v / step + 1e-6) * step + step : Math.ceil(v / step - 1e-6) * step - step
    onChange(clamp(Math.round(next * 100) / 100, min, max))
  }
  const id = useId()
  return (
    <div className="step">
      <label htmlFor={id}>{label}</label>
      <div>
        <button type="button" onClick={() => move(-1)} aria-label={`Ubrat: ${label}`}><Icon name="minus" /></button>
        <NumInput id={id} className={['l4', 'l5'][num(v).length - 4] || (num(v).length > 5 ? 'l5' : '')} value={empty ? null : v} placeholder={blank ? '?' : undefined} min={min} max={max} decimals={decimals} onChange={(x) => onChange(x ?? (blank ? null : 0))} />
        <button type="button" onClick={() => move(1)} aria-label={`Přidat: ${label}`}><Icon name="plus" /></button>
      </div>
    </div>
  )
}

// ---- Hooky ----

export function useNow(ms = 1000, on = true) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), ms)
    const wake = () => document.visibilityState === 'visible' && setNow(Date.now())
    document.addEventListener('visibilitychange', wake)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake) }
  }, [ms, on])
  return now
}

export function useToday() {
  const [today, setToday] = useState(() => dayKey())
  useEffect(() => {
    const check = () => setToday(dayKey())
    const t = setInterval(check, 30e3)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check) }
  }, [])
  return today
}

const readHash = () => (typeof location === 'undefined' ? '' : location.hash.replace(/^#\/?/, ''))
export const useHash = () =>
  useSyncExternalStore(
    (f) => { window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f) },
    readHash,
    () => ''
  )
export const go = (path) => { location.hash = '#/' + path }

function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

// ---- Grafy ----

const niceStep = (range, n) => {
  const raw = range / n
  const p = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 2.5, 5, 10].map((k) => k * p).find((s) => s >= raw)
}

// points: [{ x: číslo, y, label, sub }]
// mark: 'best' popíše nejvyšší hodnotu (rekord), 'last' tu poslední (tělesná váha)
export function LineChart({ points, unit = '', height = 190, title, mark = 'best' }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState(null)
  const ys = points.map((p) => p.y)
  const lo0 = Math.min(...ys)
  const hi0 = Math.max(...ys)
  const step = niceStep(Math.max(hi0 - lo0, hi0 * 0.1, 1), 3)
  const lo = Math.max(0, Math.floor(lo0 / step) * step - (lo0 % step === 0 && lo0 > 0 ? step : 0))
  const hi = Math.ceil(hi0 / step) * step + (hi0 % step === 0 ? step : 0)
  const L = 42, R = 14, T = 22, B = 26
  const x0 = points[0].x
  const span = points.at(-1).x - x0 || 1
  const X = (p) => (points.length === 1 ? L + (w - L - R) / 2 : L + ((p.x - x0) / span) * (w - L - R))
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (height - T - B)
  const best = mark === 'last' ? points.length - 1 : points.reduce((b, p, i) => (p.y > points[b].y ? i : b), 0)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(p.y).toFixed(1)}`).join('')
  const ticks = []
  for (let v = lo; v <= hi + 1e-6; v += step) ticks.push(Math.round(v * 100) / 100)
  const pick = (e) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    let bi = 0
    points.forEach((p, i) => { if (Math.abs(X(p) - x) < Math.abs(X(points[bi]) - x)) bi = i })
    setHover(bi)
  }
  const key = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (d) { e.preventDefault(); setHover((h) => clamp((h ?? points.length - 1) + d, 0, points.length - 1)) }
  }
  const h = hover === null ? null : points[hover]
  return (
    <div className="chart" ref={ref} tabIndex={0} role="img" onKeyDown={key} onBlur={() => setHover(null)}
      aria-label={`${title}. První: ${num(points[0].y)} ${unit}, nejvíc: ${num(hi0)} ${unit}, poslední: ${num(points.at(-1).y)} ${unit}.`}>
      {w > 0 && (
        <svg height={height} onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line className="grid" x1={L} x2={w - R} y1={Y(t)} y2={Y(t)} />
              <text x={L - 8} y={Y(t) + 4} textAnchor="end">{num(t)}</text>
            </g>
          ))}
          <text x={points.length === 1 ? X(points[0]) : L} y={height - 6} textAnchor={points.length === 1 ? 'middle' : 'start'}>{points[0].label}</text>
          {points.length > 1 && <text x={w - R} y={height - 6} textAnchor="end">{points.at(-1).label}</text>}
          {points.length > 1 && <path d={`${path}L${X(points.at(-1)).toFixed(1)} ${Y(lo)}L${X(points[0]).toFixed(1)} ${Y(lo)}Z`} fill="var(--chart)" opacity="0.12" />}
          <path d={path} fill="none" stroke="var(--chart)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
          {h && <line x1={X(h)} x2={X(h)} y1={T - 6} y2={height - B} stroke="var(--line2)" />}
          {points.map((p, i) => (i === best || i === hover || i === points.length - 1 || points.length <= 12) && (
            <circle key={i} cx={X(p)} cy={Y(p.y)} r={i === best || i === hover ? 5.5 : 4} fill="var(--chart)" stroke="var(--card)" strokeWidth="2" />
          ))}
          {hover === null && <text className="strong" x={clamp(X(points[best]), L + 26, w - R - 26)} y={Y(points[best].y) - 11} textAnchor="middle">{num(points[best].y)} {unit}</text>}
        </svg>
      )}
      {!w && <div style={{ height }} />}
      {h && <div className="tip" style={{ left: clamp(X(h), 62, w - 62), top: Y(h.y) - 12 }}><b>{num(h.y)} {unit}</b>{h.sub || h.label}</div>}
    </div>
  )
}

// bars: [{ y, label, sub }], poslední je aktuální
export function ColumnChart({ bars, format, height = 150, title }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState(null)
  const max = Math.max(...bars.map((b) => b.y), 1)
  const T = 24, B = 24
  const slot = w / bars.length
  const bw = Math.min(24, slot - 6)
  const H = (v) => (v / max) * (height - T - B)
  const sel = hover ?? bars.length - 1
  // Popisek je širší než sloupec, proto stojí nad nejvyšším sloupcem, který pod ním je
  const text = format(bars[sel].y)
  const half = text.length * 3.9 + 3
  const at = clamp(slot * (sel + 0.5), half, w - half)
  const under = Math.max(...bars.map((b, i) => (Math.abs(slot * (i + 0.5) - at) < half + bw / 2 ? b.y : 0)))
  return (
    <div className="chart" ref={ref} aria-label={title} role="group">
      {w > 0 && (
        <svg height={height} onPointerLeave={() => setHover(null)}>
          <line className="grid" x1="0" x2={w} y1={height - B} y2={height - B} />
          {bars.map((b, i) => {
            const cx = slot * (i + 0.5)
            const bh = b.y > 0 ? Math.max(3, H(b.y)) : 0
            const r = Math.min(4, bh)
            const y = height - B - bh
            return (
              <g key={i} tabIndex={0} role="img" aria-label={`${b.sub}: ${format(b.y)}`} style={{ outline: 'none' }} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
                <rect x={cx - slot / 2} y="0" width={slot} height={height} fill="transparent" />
                {bh > 0 && <path d={`M${cx - bw / 2} ${height - B}V${y + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${height - B}z`} fill="var(--chart)" opacity={i === sel ? 1 : 0.5} />}
                {(i === sel || bars.length <= 8 || i % 2 === (bars.length - 1) % 2) && <text x={cx} y={height - 5} textAnchor="middle" className={i === sel ? 'strong' : ''}>{b.label}</text>}
              </g>
            )
          })}
          {(hover !== null || bars[sel].y > 0) && <text className="strong" x={at} y={height - B - H(under) - 8} textAnchor="middle">{text}</text>}
        </svg>
      )}
      {!w && <div style={{ height }} />}
    </div>
  )
}
