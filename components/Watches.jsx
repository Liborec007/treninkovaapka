'use client'
import { useRef, useState } from 'react'
import { addDays, dayKey, fmtDateYear } from '@/lib/dates.js'
import { count, num } from '@/lib/format.js'
import { fromWatch, hasWatch, toSession } from '@/lib/garmin.js'
import { native } from '@/lib/native.js'
import { healthNow } from '@/lib/phone.js'
import { dismiss, saveSettings, takeDelivery, useStore } from '@/lib/store.js'
import { readWatchFiles } from '@/lib/watchfile.js'
import { GarminPanel } from './Garmin.jsx'
import { ask, go, Icon, Seg, Sheet, toast } from './ui.jsx'

// ios = posílá tréninky do Apple Zdraví, android = do Health Connect
const BRANDS = [
  { id: 'garmin', name: 'Garmin', ios: true, android: true, steps: ['Na počítači otevři connect.garmin.com a vyber aktivitu.', 'V nabídce s ozubeným kolem zvol export původního souboru.', 'Soubor nahraj sem, ZIP nemusíš rozbalovat.'] },
  { id: 'apple', name: 'Apple Watch', ios: true, steps: ['V iPhonu otevři appku Zdraví a klepni vpravo nahoře na svůj profil.', 'Úplně dole zvol export všech zdravotních dat. Chvíli to trvá.', 'Soubor si ulož a vyber ho tady. Jsou v něm všechny tréninky i VO2max.'] },
  { id: 'samsung', name: 'Samsung Galaxy Watch', android: true, steps: ['V Samsung Health otevři Nastavení a zvol stažení osobních údajů.', 'V telefonu najdi mezi staženými soubory složku Samsung Health.', 'Vyber soubor, který se jmenuje com.samsung.shealth.exercise, pak číslo a csv.'] },
  { id: 'huawei', name: 'Huawei', ios: true, steps: ['V appce Huawei Health otevři záznam cvičení venku.', 'Klepni na ikonu trasy a zvol export trasy.', 'Vyber GPX nebo TCX, soubor ulož a nahraj sem.'], note: 'Tréninky bez GPS Huawei do souboru neuloží.' },
  { id: 'xiaomi', name: 'Xiaomi a Redmi', ios: true, android: true, steps: ['V appce Mi Fitness otevři záznam tréninku.', 'Klepni na tři tečky a zvol Export. Mají ho novější hodinky a náramky.', 'Soubor TCX ulož a nahraj sem.'] },
  { id: 'suunto', name: 'Suunto', ios: true, android: true, steps: ['V appce Suunto otevři trénink.', 'V nabídce tréninku zvol export souboru FIT.', 'Soubor ulož a nahraj sem.'] },
  { id: 'polar', name: 'Polar', ios: true, android: true, steps: ['Na webu flow.polar.com otevři trénink.', 'Zvol export a vyber TCX nebo GPX.', 'Soubor nahraj sem.'] },
  { id: 'coros', name: 'Coros', ios: true, android: true, steps: ['V appce Coros otevři aktivitu a klepni na sdílení.', 'Zvol export dat a soubor FIT.', 'Soubor ulož a nahraj sem.'] },
  { id: 'amazfit', name: 'Amazfit', ios: true, android: true, steps: ['V appce Zepp otevři trénink.', 'V nabídce tréninku zvol export a vyber FIT, TCX nebo GPX.', 'Soubor ulož a nahraj sem.'] },
  { id: 'jine', name: 'Jiné hodinky nebo Strava', ios: true, android: true, steps: ['Umíme soubory FIT, GPX a TCX, i zabalené v ZIPu.', 'Ze Stravy stáhneš původní soubor na webu, v nabídce u aktivity.', 'Můžeš vybrat i víc souborů najednou.'] },
]

function autoText(b) {
  const phone = native()?.health?.name
  if (phone) {
    const works = phone === 'Apple Zdraví' ? b.ios : b.android
    if (works) return `Appka výrobce posílá tréninky do ${phone === 'Apple Zdraví' ? 'Apple Zdraví' : 'Health Connect'}. Povol to v jejím nastavení a nahoře připoj ${phone}.`
    return b.id === 'huawei' ? 'Huawei na Androidu tréninky do Health Connect neposílá, použij soubor.' : 'V tomhle telefonu to samo nejde, použij soubor.'
  }
  const via = [b.ios && 'na iPhonu přes Apple Zdraví', b.android && 'na Androidu přes Health Connect'].filter(Boolean).join(', ')
  return `Web se k hodinkám sám nedostane. Umět to bude appka do telefonu, kterou chystáme: ${via}.`
}

export default function Watches({ path }) {
  const s = useStore()
  const input = useRef(null)
  const [brand, setBrand] = useState(() => BRANDS.find((b) => b.id === path[0]) || null)
  const [state, setState] = useState(null)
  const [range, setRange] = useState(365)
  const [busy, setBusy] = useState(false)
  const phone = native()?.health
  const today = dayKey()

  const read = async (files) => {
    if (!files.length) return
    setBrand(null)
    setState({ progress: 0 })
    const r = await readWatchFiles(files, (p) => setState((x) => (x?.progress !== undefined ? { progress: p } : x)))
    setState(r.activities.length || r.vo2.length ? r : { bad: r.bad.length ? r.bad : [files[0].name], activities: [], vo2: [], empty: true })
  }
  const all = (state?.activities || []).map((a) => [a, toSession(a)]).filter(([, x]) => x)
  const old = all.some(([, x]) => x.date < addDays(today, -90))
  const picked = all.filter(([, x]) => !old || !range || x.date >= addDays(today, -range))
  const runs = picked.filter(([, x]) => ['run', 'treadmill'].includes(x.cardio?.type))
  const gym = picked.filter(([, x]) => x.kind === 'strength')

  const accept = () => {
    const r = takeDelivery({ activities: picked.map(([a]) => a), vo2: state.vo2 })
    setState(null)
    toast(r.added + r.paired ? `Přidáno: ${count(r.added + r.paired, 'aktivita', 'aktivity', 'aktivit')}` : 'Všechno už v appce máš', { icon: 'check', ms: 5000 })
    go('pokrok')
  }
  const connect = async () => {
    setBusy(true)
    const r = await phone.connect().catch(() => 'chyba')
    if (r === 'ok') {
      saveSettings({ health: true })
      const got = await healthNow(true)
      toast(got?.added ? `Přidáno: ${count(got.added, 'aktivita', 'aktivity', 'aktivit')}` : `${phone.name} je připojené`, { icon: 'check', ms: 5000 })
    } else toast(r === 'chybi' ? 'V telefonu chybí Health Connect. Nainstaluj ho z Google Play a zkus to znovu.' : `${phone.name} appku k tréninkům nepustilo. Povolíš to v nastavení telefonu.`, { ms: 6000 })
    setBusy(false)
  }

  return (
    <main className="screen bare">
      <header>
        <button className="icon-btn" onClick={() => (state ? setState(null) : go('profil'))} aria-label="Zpět" style={{ marginLeft: -10 }}><Icon name="left" /></button>
        <h1 style={{ flex: 1, fontSize: 25 }}>{state ? 'Ze souboru' : 'Připojit hodinky'}</h1>
      </header>
      <input ref={input} type="file" multiple hidden onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; read(f) }} />

      {state?.progress !== undefined && <p className="muted"><i className="spin" style={{ display: 'inline-block', verticalAlign: '-4px', marginRight: 10 }} />Čtu soubor… {state.progress > 0.02 ? `${Math.round(state.progress * 100)} %` : ''}</p>}
      {state?.empty && (
        <>
          <p className="note bad" role="alert">V souboru {state.bad[0]} jsme žádný trénink nenašli. Umíme FIT, GPX, TCX, export z Apple Zdraví a ze Samsung Health.</p>
          <button className="btn wide" style={{ marginTop: 14 }} onClick={() => input.current.click()}>Vybrat jiný soubor</button>
        </>
      )}
      {state?.activities && !state.empty && (
        <>
          <p style={{ fontSize: 17 }}>{picked.length ? `${count(picked.length, 'aktivita', 'aktivity', 'aktivit')} od ${fmtDateYear(picked[0][1].date)}. Co už v appce máš, to se nezdvojí.` : 'V tomhle období nic není.'}</p>
          {old && <div style={{ marginTop: 16 }}><Seg label="Jak daleko zpátky" value={range} options={[[90, '3 měsíce'], [365, 'Rok'], [0, 'Všechno']]} onChange={setRange} /></div>}
          <div className="stats" style={{ margin: '18px 0 6px' }}>
            <div className="stat"><b>{num(runs.reduce((a, [, x]) => a + (x.cardio.km || 0), 0), 0)} km</b><span>{count(runs.length, 'běh', 'běhy', 'běhů')}</span></div>
            <div className="stat"><b>{gym.length}×</b><span>posilovna</span></div>
            <div className="stat"><b>{picked.length - runs.length - gym.length}×</b><span>ostatní pohyb</span></div>
          </div>
          {state.vo2.length > 0 && <p className="muted" style={{ marginTop: 12 }}>K tomu VO2max, naposledy {num(state.vo2.at(-1).v, 1)}.</p>}
          {state.bad.length > 0 && <p className="note" style={{ marginTop: 14 }}>Tohle se přečíst nepovedlo: {state.bad.slice(0, 3).join(', ')}{state.bad.length > 3 ? ' a další' : ''}.</p>}
          <button className="btn primary wide" style={{ marginTop: 20 }} disabled={!picked.length && !state.vo2.length} onClick={accept}>Přidat do appky</button>
        </>
      )}

      {!state && (
        <>
          {phone && (
            <section className="card-line" style={{ marginBottom: 20, padding: 16 }}>
              <b>{phone.name}</b>
              <p className="muted" style={{ margin: '4px 0 12px' }}>{s.settings.health ? 'Připojeno. Nové tréninky z hodinek se přidají samy, když appku otevřeš.' : 'Appka si odtud sama vezme tréninky, tep a VO2max. Nic jiného nečte a nic nezapisuje.'}</p>
              {s.settings.health ? (
                <div className="btn-row" style={{ marginTop: 0 }}>
                  <button className="btn s" disabled={busy} onClick={async () => { setBusy(true); const r = await healthNow(true); setBusy(false); toast(r?.added ? `Přidáno: ${count(r.added, 'aktivita', 'aktivity', 'aktivit')}` : 'Nic nového', { icon: 'check' }) }}>{busy ? <i className="spin" /> : 'Zkontrolovat teď'}</button>
                  <button className="btn s" style={{ background: 'none', color: 'var(--t2)' }} onClick={async () => { if (await ask({ title: `Odpojit ${phone.name}?`, text: 'Dosavadní aktivity zůstanou, nové přestanou chodit.', yes: 'Odpojit', danger: true })) saveSettings({ health: false }) }}>Odpojit</button>
                </div>
              ) : <button className="btn primary wide" disabled={busy} onClick={connect}>{busy ? 'Připojuji…' : `Připojit ${phone.name}`}</button>}
            </section>
          )}
          <p className="muted">Vyber svoje hodinky. Tréninky z nich se přidají k těm z appky, i s tepem.</p>
          <ul className="list" style={{ marginTop: 10 }}>
            {BRANDS.map((b) => <li key={b.id}><button className="row" onClick={() => setBrand(b)}><span className="grow"><b>{b.name}</b></span><Icon name="right" size={18} /></button></li>)}
          </ul>
        </>
      )}

      <Sheet open={!!brand} onClose={() => setBrand(null)} title={brand?.name || ''}>
        {brand && (
          <>
            {brand.id === 'garmin' && !s.settings.garminKey && <button className="btn primary wide" style={{ marginBottom: 22 }} onClick={() => go('garmin')}>Napojit přímo, ať to chodí samo</button>}
            <h3 className="legend">{brand.id === 'garmin' ? 'Nebo ze souboru' : 'Hned teď ze souboru'}</h3>
            <ol className="howto">{brand.steps.map((t) => <li key={t}>{t}</li>)}</ol>
            {brand.note && <p className="muted small" style={{ marginTop: 8 }}>{brand.note}</p>}
            <button className={`btn wide ${brand.id === 'garmin' ? '' : 'primary'}`} style={{ marginTop: 16 }} onClick={() => input.current.click()}>Vybrat soubor</button>
            {!(brand.id === 'garmin' && !phone) && <><h3 className="legend" style={{ marginTop: 26 }}>Samo</h3><p className="muted">{autoText(brand)}</p></>}
          </>
        )}
      </Sheet>
    </main>
  )
}

// Nabídka na úvodní obrazovce, dokud tu žádné hodinky nejsou
export function ConnectCard() {
  const s = useStore()
  const { box, garminKey, health } = s.settings
  const phone = native()?.health?.name
  const direct = (title, text, button, key) => (
    <section className="connect">
      <b>{title}</b>
      <p>{text}</p>
      {key && <button className="icon-btn" aria-label="Teď ne, skrýt" onClick={() => dismiss(key)}><Icon name="x" size={18} /></button>}
      <div className="btn-row"><button className="btn" onClick={() => go('garmin')}>{button}</button></div>
    </section>
  )
  if (garminKey && s.garmin?.bad) return direct('Garmin se odpojil', 'Osobní klíč přestal platit, nejspíš vypršel. Vytvoř si nový a vlož ho.', 'Vložit nový klíč')
  if (box && !garminKey && !health && !s.dismissed.klic) return direct('Ať nové tréninky chodí samy', 'Garmin umí dát appce osobní klíč. Vytvoříš ho jednou za rok.', 'Napojit Garmin přímo', 'klic')
  if (hasWatch(s) || s.dismissed.hodinky) return null
  return (
    <section className="connect">
      <b>Připojit hodinky</b>
      <p>Tréninky z nich se přidají sem a appka pozná, kdy máš ubrat.</p>
      <button className="icon-btn" aria-label="Nemám hodinky, skrýt" onClick={() => dismiss('hodinky')}><Icon name="x" size={18} /></button>
      <div className="btn-row"><button className="btn" onClick={() => go(phone ? 'hodinky' : 'garmin')}>{phone || 'Garmin'}</button><button className="btn" onClick={() => go(phone ? 'garmin' : 'hodinky')}>{phone ? 'Garmin' : 'Jiné'}</button></div>
    </section>
  )
}

// Řádek v profilu
export function WatchesPanel() {
  const s = useStore()
  const n = s.sessions.filter((x) => !x.deleted && (fromWatch(x) || x.garmin)).length
  const phone = s.settings.health && native()?.health?.name
  return (
    <>
      <GarminPanel />
      <section className="block">
        {!s.settings.box && !s.settings.garminKey && <h2>Hodinky</h2>}
        <ul className="list"><li><button className="row" onClick={() => go('hodinky')}><span className="badge-icon"><Icon name="timer" /></span><span className="grow"><b>{phone ? `Připojeno přes ${phone}` : s.settings.box || s.settings.garminKey ? 'Přidat další hodinky' : 'Připojit hodinky'}</b><small>{n ? `Z hodinek tu je ${count(n, 'aktivita', 'aktivity', 'aktivit')}` : phone ? 'Nové tréninky se přidají samy' : 'Apple, Garmin, Samsung, Huawei, Xiaomi, Suunto…'}</small></span><Icon name="right" size={18} /></button></li></ul>
      </section>
    </>
  )
}
