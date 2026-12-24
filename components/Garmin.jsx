'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { checkBox, emptyBox, openBox, received } from '@/lib/box.js'
import { garminNow, garminOff, looksLikeKey } from '@/lib/connect.js'
import { formatCode, parseCode } from '@/lib/crypto.js'
import { mergeActivities, mergeVo2, toSession } from '@/lib/garmin.js'
import { count, num } from '@/lib/format.js'
import { fmtDateYear } from '@/lib/dates.js'
import { native } from '@/lib/native.js'
import { saveSettings, takeDelivery, useStore } from '@/lib/store.js'
import { ask, go, Icon, toast, Toggle } from './ui.jsx'
import { useInstall } from './Install.jsx'

const KEY_PAGE = 'https://connect.garmin.com/app/settings/personalApiToken'

const ERRORS = {
  code: 'Tenhle klíč nebo kód nesedí. Zkopíruj ho celý a zkus to znovu.',
  key: 'Garmin tenhle klíč nepřijal. Zkopíruj ho celý, nebo si v Garminu vytvoř nový.',
  limit: 'Garmin teď chce chvíli pauzu. Zkus to za pár minut.',
  garmin: 'Garmin teď neodpovídá. Zkus to za chvíli.',
  empty: 'Tady teď nic nečeká. Buď už je to v appce, nebo data ještě nedorazila.',
  offline: 'Nejde se připojit. Zkontroluj internet a zkus to znovu.',
  server: 'Server teď neodpovídá. Zkus to za chvíli.',
}

// Stejným tlačítkem se vkládá osobní klíč z Garminu i 20místný kód schránky (třeba s celým odkazem)
const kindOf = (text) => {
  const t = text.trim()
  if (/\s/.test(t) || t.includes('/garmin/') || /^\w{4}(-?\w{4}){4}$/.test(t)) return parseCode(t) ? 'code' : null
  return looksLikeKey(t) ? 'key' : null
}

const added = (r) => (r.added + r.paired ? `Přidáno: ${count(r.added + r.paired, 'aktivita', 'aktivity', 'aktivit')}` : null)

export default function Garmin({ path }) {
  const s = useStore()
  const [code, setCode] = useState('')
  const [box, setBox] = useState(path[0] ? { loading: true } : null)
  const [plan, setPlan] = useState(true)
  const [again, setAgain] = useState(false) // napojeno už je, ale chce vložit jiný klíč
  const field = useRef(null)
  const { env } = useInstall()
  const load = async (c) => { setBox({ loading: true }); setBox(await openBox(c)) }
  const connect = async (key) => {
    setBox({ loading: true })
    const r = await garminNow({ force: true, key: key.trim() })
    if (!r || r.error) return setBox({ error: r?.error || 'server' })
    toast(added(r) || 'Garmin je napojený', { icon: 'check', ms: 5000 })
    go('')
  }
  const use = (text) => ({ code: () => load(text), key: () => connect(text) })[kindOf(text)]
  useEffect(() => { if (path[0]) load(path[0]); else setBox(null) }, [path[0]])

  const d = box?.data
  const list = (d?.activities || []).map(toSession).filter(Boolean).sort((a, b) => a.start - b.start)
  const runs = list.filter((x) => ['run', 'treadmill'].includes(x.cardio?.type))
  const gym = list.filter((x) => x.kind === 'strength')
  const rest = list.length - runs.length - gym.length
  const vo2 = mergeVo2([], d?.vo2)
  const fresh = useMemo(() => (d ? mergeActivities(s.sessions, d.activities || []) : null), [d, s.sessions])
  const linked = !!s.settings.garminKey && !s.garmin?.bad && !again
  const already = !!box?.code && s.settings.box === box.code && (box.error === 'empty' || (!!d && !fresh.added && !fresh.paired))
  const race = d?.race && !(s.plan?.race?.kind === d.race.kind && s.plan.race.date === d.race.date) ? d.race : null
  // iPhone dává ikoně na ploše vlastní úložiště, z Safari se do ní bez účtu nic nedostane
  const elsewhere = !!path[0] && env?.ios && !env.installed && !s.sync

  // Prohlížeč uvnitř androidí appky ke zkopírovanému textu nesmí, tam zbývá políčko
  const canPaste = !!navigator.clipboard?.readText && !(native() && env?.android)
  const paste = async () => {
    const hold = 'Podrž prst v políčku a vyber Vložit.'
    try {
      const text = await navigator.clipboard.readText()
      const go = use(text)
      if (go) return go()
      toast(text.trim() ? 'Zkopírovaný text není klíč. Zkopíruj klíč z Garminu a zkus to znovu.' : `Nic zkopírovaného nevidím. ${hold}`, { ms: 6000 })
    } catch {
      toast(hold, { ms: 6000 })
    }
    field.current?.focus()
  }
  const copy = () => navigator.clipboard.writeText(formatCode(box.code)).then(() => toast('Kód je zkopírovaný', { icon: 'check' }), () => toast(`Opiš si ho: ${formatCode(box.code)}`, { ms: 15000 }))

  const accept = async () => {
    const r = takeDelivery(d, { plan: plan && !!race, box: box.code })
    received(box.code)
    toast(added(r) || 'Garmin je napojený', { icon: 'check', ms: 5000 })
    go(s.settings.simple ? '' : plan && race ? 'plan' : 'pokrok')
  }

  return (
    <main className="screen bare">
      <header>
        <button className="icon-btn" onClick={() => go('')} aria-label="Zpět" style={{ marginLeft: -10 }}><Icon name="left" /></button>
        <h1 style={{ flex: 1, fontSize: 25 }}>{d?.who ? `Garmin: ${d.who}` : 'Garmin'}</h1>
      </header>
      {box?.loading && <p className="muted"><i className="spin" style={{ display: 'inline-block', verticalAlign: '-4px', marginRight: 10 }} />Načítám data z Garminu…</p>}
      {already && <><p className="note">Garmin je napojený a všechno, co poslal, už v appce máš.</p><button className="btn primary wide" style={{ marginTop: 14 }} onClick={() => go('')}>Zavřít</button></>}
      {box?.error && !already && <p className="note bad" role="alert">{ERRORS[box.error]}</p>}
      {!box && linked && (
        <>
          <p className="note">Garmin je napojený. Nové tréninky se přidají samy, když appku otevřeš.</p>
          <button className="btn primary wide" style={{ marginTop: 14 }} onClick={() => go('')}>Zavřít</button>
          <button className="link" style={{ marginTop: 18, display: 'block' }} onClick={() => setAgain(true)}>Vložit jiný klíč</button>
        </>
      )}
      {(box ? box.error && !already && !(box.error === 'empty' && path[0]) : !linked) && (
        <>
          <p style={{ fontSize: 17, margin: '4px 0 0' }}>Appka si bude tréninky, tep a noční HRV brát z Garminu sama. Stačí jí jednou dát tvůj osobní klíč.</p>
          <section className="block">
            <h2>1. Vytvoř si klíč</h2>
            <ol className="howto" style={{ marginBottom: 14 }}>
              <li>Otevři Garmin Connect a přihlas se. Nejlíp to jde na počítači.</li>
              <li>Vytvoř nový klíč (Create Key), potvrď podmínky a platnost vyber na rok.</li>
              <li>Potvrď (Create) a klíč hned zkopíruj, ukáže se jen jednou.</li>
            </ol>
            <a className="btn wide" href={KEY_PAGE} target="_blank" rel="noreferrer">Otevřít Garmin Connect</a>
          </section>
          <section className="block">
            <h2>2. Vlož ho sem</h2>
            {canPaste && <button className="btn primary wide" onClick={paste}>Vložit zkopírovaný klíč</button>}
            {canPaste && (env?.ios || env?.android) && <p className="muted small" style={{ marginTop: 8, textAlign: 'center' }}>Telefon se ještě zeptá, klepni na {env.ios ? 'Vložit' : 'Povolit'}.</p>}
            <form style={{ marginTop: canPaste ? 18 : 0 }} onSubmit={(e) => { e.preventDefault(); (use(code) || (() => setBox({ error: 'code' })))() }}>
              <label className="field"><span>{canPaste ? 'Nebo ho sem napiš' : 'Klíč z Garminu (podrž prst a vyber Vložit)'}</span><input ref={field} className="input" value={code} onChange={(e) => { setCode(e.target.value); if (/^\w{4}(-\w{4}){4}$/.test(e.target.value.trim())) use(e.target.value)?.() }} autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} /></label>
              {code.trim() && <button className={`btn wide ${canPaste ? '' : 'primary'}`} style={{ marginTop: 14 }}>Pokračovat</button>}
            </form>
          </section>
          <p className="muted small" style={{ marginTop: 22 }}>Klíč umí data jen číst. Zůstane v appce, server ho jen předá Garminu. Zrušit ho můžeš v Garminu kdykoli.{s.sync ? ' Když ho vložíš na počítači do stejného účtu, objeví se tu sám.' : ''} Máš 20místný kód? Vlož ho stejně.</p>
          <button className="link" style={{ marginTop: 14, display: 'block' }} onClick={() => go('hodinky/garmin')}>Nahrát tréninky ze souboru</button>
        </>
      )}
      {d && !already && (
        <>
          {list.length > 0 && (
            <>
              <p style={{ fontSize: 17 }}>{count(list.length, 'aktivita', 'aktivity', 'aktivit')} od {fmtDateYear(list[0].date)}. Co už v appce máš, to se nezdvojí, jen se doplní tep.</p>
              <div className="stats" style={{ margin: '18px 0 6px' }}>
                <div className="stat"><b>{num(runs.reduce((a, x) => a + (x.cardio.km || 0), 0), 0)} km</b><span>{count(runs.length, 'běh', 'běhy', 'běhů')}</span></div>
                <div className="stat"><b>{gym.length}×</b><span>posilovna</span></div>
                <div className="stat"><b>{rest}×</b><span>ostatní pohyb</span></div>
              </div>
            </>
          )}
          <ul className="list" style={{ margin: '10px 0' }}>
            {d.zones?.z && <li className="row"><span className="badge-icon"><Icon name="timer" /></span><span className="grow"><b>Tepové zóny</b><small>Lehký běh {d.zones.z[1]}–{d.zones.z[2] - 1} tepů</small></span></li>}
            {vo2.length > 0 && <li className="row"><span className="badge-icon ok"><Icon name="arrowUp" /></span><span className="grow"><b>VO2max {num(vo2.at(-1).v, 1)}</b><small>{vo2.length > 1 ? `S vývojem od ${fmtDateYear(vo2[0].date)}` : fmtDateYear(vo2[0].date)}</small></span></li>}
          </ul>
          {race && (
            <div className="card-line">
              <Toggle checked={plan} onChange={setPlan}><b style={{ display: 'block' }}>Nasadit přípravu: {race.name || 'závod'}</b><small className="muted">Závod {fmtDateYear(race.date)}.{s.plan ? ` Nahradí plán ${s.plan.name}, zapsané tréninky zůstanou a k původnímu plánu se můžeš vrátit.` : ''}</small></Toggle>
            </div>
          )}
          {elsewhere && (
            <div className="note" style={{ marginTop: 14 }}><b style={{ color: 'var(--t1)' }}>Otevíráš appku ikonou na ploše?</b><br />Ta má v iPhonu vlastní data a odsud se do ní nic nedostane. Zkopíruj kód, otevři ji ikonou, dej v ní Připojit hodinky, Garmin a vlož ho.
              <div style={{ marginTop: 8 }}><button className="link" onClick={copy}>Zkopírovat kód</button></div></div>
          )}
          <p className="muted small" style={{ marginTop: 16 }}>{s.sync?.email ? `Uloží se do účtu ${s.sync.email}.` : 'Nejsi v účtu, data zůstanou jen v tomhle zařízení.'} Další aktivity si appka vyzvedne sama.</p>
          <button className="btn primary wide" style={{ marginTop: 14 }} onClick={accept}>Přidat do appky</button>
          {!s.sync && <button className="btn wide" style={{ marginTop: 10 }} onClick={() => { sessionStorage.setItem('garmin', box.code); go('ucet/prihlasit') }}>Nejdřív se přihlásit</button>}
        </>
      )}
    </main>
  )
}

// Řádek v profilu, když už je napojeno
export function GarminPanel() {
  const s = useStore()
  const [busy, setBusy] = useState(false)
  const { garminKey, box, boxAt } = s.settings
  if (!garminKey && !box) return null
  const at = garminKey ? s.garmin?.at : boxAt
  const bad = garminKey && s.garmin?.bad
  const check = async () => {
    setBusy(true)
    const r = garminKey ? await garminNow({ force: true }) : await checkBox(true)
    setBusy(false)
    toast(!r ? 'Teď se nejde připojit, zkus to za chvíli' : r.error ? ERRORS[r.error] || ERRORS.server : added(r) || 'Nic nového', { icon: r && !r.error ? 'check' : undefined })
  }
  const off = async () => {
    if (!(await ask({ title: 'Odpojit Garmin?', text: 'Dosavadní aktivity v appce zůstanou, nové přestanou chodit.', yes: 'Odpojit', danger: true }))) return
    if (garminKey) garminOff()
    if (box) { emptyBox(box); saveSettings({ box: null, boxAt: null }) }
  }
  return (
    <section className="block">
      <h2>Garmin</h2>
      {bad ? <p className="note bad">Garmin klíč už nepřijímá, nejspíš vypršel. Vytvoř si nový.</p>
        : <p className="muted">{garminKey ? 'Napojeno přímo, nové tréninky se přidají, když appku otevřeš.' : 'Napojeno kódem.'}{at ? ` Naposledy ${new Date(at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })}.` : ''}</p>}
      <div className="btn-row" style={{ marginTop: 12 }}>
        {bad ? <button className="btn s" onClick={() => go('garmin')}>Vložit nový klíč</button> : <button className="btn s" onClick={check} disabled={busy}>{busy ? <i className="spin" /> : 'Zkontrolovat teď'}</button>}
        <button className="btn s" style={{ background: 'none', color: 'var(--t2)' }} onClick={off}>Odpojit</button>
      </div>
      {!garminKey && <button className="btn wide" style={{ marginTop: 12 }} onClick={() => go('garmin')}>Napojit přímo, ať tréninky chodí samy</button>}
    </section>
  )
}
