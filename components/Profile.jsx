'use client'
import { useMemo, useRef, useState } from 'react'
import { ENVS, exerciseMap } from '@/lib/exercises.js'
import { weeklyGoals } from '@/lib/engine.js'
import { exportWorkbook, parseImport, templateWorkbook } from '@/lib/exchange.js'
import { dayKey, fmtMinutes } from '@/lib/dates.js'
import { count, num, tons } from '@/lib/format.js'
import { canBuzz, native, SITE } from '@/lib/native.js'
import { importSessions, isSaveFailed, resetAll, saveProfile, saveSettings, usePlan, useStore } from '@/lib/store.js'
import { ask, go, Icon, NumInput, Seg, Sheet, toast, Toggle } from './ui.jsx'
import { AccountPanel } from './Account.jsx'
import { InstallHelp, useInstall } from './Install.jsx'
import { GOALS, LEVELS } from './Plan.jsx'
import { WatchesPanel } from './Watches.jsx'
import { MaxHr } from './Race.jsx'

async function saveFile(bytes, name) {
  if (native()) return native().saveFile(bytes, name)
  const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  const file = new File([bytes], name, { type })
  // V appce na ploše iPhonu stahování nejde, tak se nabídne systémové sdílení
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return } catch (e) { if (e.name === 'AbortError') return }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10e3)
}

function ExcelImport({ s, map }) {
  const input = useRef(null)
  const [res, setRes] = useState(null)
  const read = async (file) => {
    if (!file) return
    try {
      if (file.size > 8e6) throw new Error('Soubor je moc velký.')
      setRes(parseImport(new Uint8Array(await file.arrayBuffer()), s, map))
    } catch (e) {
      setRes({ failed: /[ěščřžýáíéúůóťďň]/i.test(e.message) ? e.message : 'Tenhle soubor nejde přečíst. Ulož ho v Excelu jako .xlsx a zkus to znovu.' })
    }
  }
  return (
    <>
      <input ref={input} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { read(e.target.files[0]); e.target.value = '' }} />
      <button className="row" onClick={() => input.current.click()}><Icon name="upload" /><span className="grow"><b>Nahrát z Excelu</b><small>Starší tréninky podle šablony</small></span><Icon name="right" size={18} /></button>
      <Sheet open={!!res} onClose={() => setRes(null)} title="Nahrát z Excelu"
        foot={res?.added > 0 && <button className="btn primary wide" onClick={() => { importSessions(res.sessions, res.custom); setRes(null); toast(`Nahráno: ${count(res.sessions.length, 'trénink', 'tréninky', 'tréninků')}`, { icon: 'check' }) }}>Nahrát {count(res.added, 'sérii', 'série', 'sérií')}</button>}>
        {res?.failed && <p className="note bad">{res.failed}</p>}
        {res && !res.failed && (
          <>
            <p>{res.added ? `V souboru je ${count(res.sessions.length, 'trénink', 'tréninky', 'tréninků')} a ${count(res.added, 'nová série', 'nové série', 'nových sérií')}.` : 'V souboru není nic nového.'}</p>
            {res.duplicates > 0 && <p className="muted" style={{ marginTop: 8 }}>{count(res.duplicates, 'série', 'série', 'sérií')} už v appce máš, ty se přeskočí.</p>}
            {res.custom.length > 0 && <p className="muted" style={{ marginTop: 8 }}>Neznámé cviky založíme jako vlastní: {res.custom.map((c) => c.n).join(', ')}.</p>}
            {res.errors.length > 0 && <div className="note up" style={{ marginTop: 14 }}><b>Tyhle řádky se nenahrají</b><ul style={{ marginTop: 4 }}>{res.errors.slice(0, 12).map((e) => <li key={e}>{e}</li>)}{res.errors.length > 12 && <li>a další ({res.errors.length - 12})</li>}</ul></div>}
          </>
        )}
      </Sheet>
    </>
  )
}

export default function Profile() {
  const s = useStore()
  const map = useMemo(() => exerciseMap(s.custom), [s.custom])
  const [help, setHelp] = useState(false)
  const [more, setMore] = useState(!s.settings.simple) // zjednodušené zobrazení ukáže zbytek až na klepnutí
  const install = useInstall()
  const set = s.settings
  const plan = usePlan(dayKey())
  const auto = weeklyGoals({ ...s, plan, settings: { ...set, goals: {} } }, map)
  const goal = (k, v) => saveSettings({ goals: { ...set.goals, [k]: v || null } })
  const erase = async () => {
    if (await ask({ title: 'Smazat všechno z telefonu?', text: s.sync ? 'V účtu data zůstanou, odhlásíš se a appka začne od začátku.' : 'Tréninky, plán i rekordy zmizí natrvalo. Nejsou nikde jinde uložené.', yes: 'Smazat všechno', danger: true })) { resetAll(); go('') }
  }
  return (
    <main className="screen wide">
      <header><h1>Profil</h1></header>
      {isSaveFailed() && <p className="note bad" style={{ marginBottom: 16 }}>Telefon nemá místo a poslední změny se neuložily. Uvolni místo, nebo si data stáhni do Excelu.</p>}
      <div className="cols">
        <div>
          <section className="block" style={{ marginTop: 0 }}><h2>Účet</h2><AccountPanel /></section>
          <WatchesPanel />
          <section className="block"><h2>Zobrazení</h2><Toggle checked={!set.simple} onChange={(on) => { saveSettings({ simple: !on }); setMore(on) }}><b style={{ display: 'block' }}>Podrobné zobrazení</b><small className="muted">Plán, týdenní cíle, grafy a úpravy sérií přímo při tréninku</small></Toggle></section>
          {more && <section className="block">
            <h2>O tobě</h2>
            <label className="field"><span>Jméno</span><input className="input" defaultValue={s.profile.name} key={s.profile.name} maxLength={40} autoComplete="given-name" placeholder="Nepovinné" onBlur={(e) => e.target.value.trim() !== s.profile.name && saveProfile({ name: e.target.value.trim() })} /></label>
            <div className="field"><span>Cíl</span><div className="chips">{GOALS.map(([k, v]) => <button key={k} className="chip" aria-pressed={s.profile.goal === k} onClick={() => saveProfile({ goal: k })}>{v}</button>)}</div></div>
            <div className="field"><span>Zkušenosti</span><Seg label="Zkušenosti" value={s.profile.level} options={LEVELS} onChange={(level) => saveProfile({ level })} /></div>
            <div className="field"><span>Kde nejčastěji trénuješ</span><Seg label="Prostředí" value={s.profile.env} options={Object.entries(ENVS).map(([k, v]) => [k, v.name])} onChange={(env) => saveProfile({ env })} /></div>
            <MaxHr />
          </section>}
          {!set.simple && <section className="block">
            <h2>Týdenní cíle</h2>
            <p className="muted small">Prázdné pole znamená, že cíl spočítá appka podle plánu a posledních týdnů.</p>
            <label className="field"><span>Tréninky</span><NumInput value={set.goals.workouts} max={14} decimals={false} placeholder={`teď ${num(auto.workouts)}`} onChange={(v) => goal('workouts', v)} /></label>
            <div className="two">
              <label className="field"><span>Čas</span><span className="input-unit"><NumInput value={set.goals.minutes} max={3000} decimals={false} placeholder={num(auto.minutes, 0)} onChange={(v) => goal('minutes', v)} /><i>min</i></span></label>
              <label className="field"><span>Objem</span><span className="input-unit"><NumInput value={set.goals.volume} max={999999} decimals={false} placeholder={num(auto.volume, 0)} onChange={(v) => goal('volume', v)} /><i>kg</i></span></label>
            </div>
            <p className="muted small" style={{ marginTop: 10 }}>Podle appky teď: {num(auto.workouts)}×, {fmtMinutes(auto.minutes)}{auto.volume ? `, ${tons(auto.volume)}` : ''}.</p>
          </section>}
        </div>
        <div>
          {!more && <button className="btn wide" style={{ marginTop: 26 }} onClick={() => setMore(true)}>Další nastavení</button>}
          {more && <section className="block">
            <h2>Při tréninku</h2>
            <div className="field"><span>Pauza mezi sériemi</span><Seg label="Pauza" value={set.rest} options={[[60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00']]} onChange={(rest) => saveSettings({ rest })} /><small>Platí u cviků, které nemají v plánu vlastní pauzu.</small></div>
            <div className="rows" style={{ marginTop: 10 }}>
              <Toggle checked={set.sound} onChange={(sound) => saveSettings({ sound })}>Zvuk na konci pauzy</Toggle>
              {canBuzz() && <Toggle checked={set.vibrate} onChange={(vibrate) => saveSettings({ vibrate })}>Vibrace</Toggle>}
              {native() && <Toggle checked={set.alarm} onChange={async (alarm) => { if (alarm && !(await native().allowAlarm())) return toast('Povol appce upozornění v nastavení telefonu', { ms: 5000 }); saveSettings({ alarm }) }}>Upozornit na konec pauzy i se zhasnutým displejem</Toggle>}
              <Toggle checked={set.awake} onChange={(awake) => saveSettings({ awake })}>Nechat displej rozsvícený</Toggle>
            </div>
          </section>}
          <section className="block"><h2>Vzhled</h2><Seg label="Vzhled" value={set.theme} options={[['auto', 'Automaticky'], ['dark', 'Tmavý'], ['light', 'Světlý']]} onChange={(theme) => saveSettings({ theme })} /></section>
          <section className="block">
            <h2>Data</h2>
            <ul className="list">
              <li><button className="row" onClick={() => saveFile(exportWorkbook(s, map), `treninky-${dayKey()}.xlsx`)}><Icon name="download" /><span className="grow"><b>Stáhnout do Excelu</b><small>Tréninky, rekordy, týdny, kardio</small></span></button></li>
              <li><ExcelImport s={s} map={map} /></li>
              <li><button className="row" onClick={() => saveFile(templateWorkbook(map), 'sablona-treninky.xlsx')}><Icon name="copy" /><span className="grow"><b>Šablona pro nahrání</b><small>Excel s nabídkou cviků</small></span></button></li>
              {install.env && !install.env.installed && <li><button className="row" onClick={() => (install.canPrompt ? install.prompt() : setHelp(true))}><Icon name="phone" /><span className="grow"><b>Přidat na plochu telefonu</b><small>Celá obrazovka, funguje i bez signálu</small></span><Icon name="right" size={18} /></button></li>}
              <li><button className="row" style={{ color: 'var(--bad)' }} onClick={erase}><Icon name="trash" /><span className="grow">Smazat data z telefonu</span></button></li>
            </ul>
          </section>
          <p className="muted small" style={{ marginTop: 26 }}>Appka nenahrazuje lékaře ani trenéra. Když tě při cviku něco bolí, přestaň a poraď se. <a href={`${SITE}/soukromi`} target={SITE ? '_blank' : undefined} rel="noopener">Soukromí a podmínky</a></p>
        </div>
      </div>
      <InstallHelp open={help} onClose={() => setHelp(false)} ios={!!install.env?.ios} />
    </main>
  )
}
