'use client'
import { useState } from 'react'
import { ACCOUNT_ERRORS, attach, changePassword, deleteAccount, login, logout, MIN_PASSWORD, recover, register, validEmail } from '@/lib/account.js'
import { formatCode } from '@/lib/crypto.js'
import { syncNow, SYNC_MESSAGES } from '@/lib/sync.js'
import { setSync, useStore } from '@/lib/store.js'
import { count } from '@/lib/format.js'
import { ask, go, Icon, Seg, Sheet, toast } from './ui.jsx'

function Password({ label, value, onChange, auto, hint }) {
  const [show, setShow] = useState(false)
  return (
    <label className="field">
      <span>{label}</span>
      <span className="input-unit">
        <input className="input" type={show ? 'text' : 'password'} autoComplete={auto} value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} style={{ paddingRight: 84 }} />
        <button type="button" className="link" style={{ position: 'absolute', right: 14, top: 5, margin: 0 }} onClick={() => setShow(!show)}>{show ? 'Skrýt' : 'Ukázat'}</button>
      </span>
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function CodeBox({ code }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(formatCode(code)); toast('Kód je zkopírovaný', { icon: 'check' }) } catch { toast('Označ kód a zkopíruj ho ručně') }
  }
  return (
    <>
      <p className="code">{formatCode(code)}</p>
      <button type="button" className="btn wide s" style={{ marginTop: 10 }} onClick={copy}><Icon name="copy" size={19} />Zkopírovat</button>
    </>
  )
}

export function SaveCode({ code, onDone }) {
  return (
    <>
      <p className="muted" style={{ margin: '8px 0 16px' }}>Tohle je tvůj záchranný kód. Ulož si ho do poznámek nebo si udělej snímek obrazovky. Když zapomeneš heslo, bez kódu se k datům nikdo nedostane, ani my.</p>
      <CodeBox code={code} />
      <button className="btn primary wide" style={{ marginTop: 18 }} onClick={onDone}>Mám ho uložený</button>
    </>
  )
}

// Registrace, přihlášení a zapomenuté heslo. onDone dostane true u nového účtu.
export function AccountForm({ mode: start = 'register', onMode, onDone }) {
  const s = useStore()
  const [mode, set] = useState(start)
  const setMode = (m) => { set(m); setError(null); if (m === 'recover' || mode === 'recover') setPassword(''); onMode?.(m) }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [created, setCreated] = useState(null)
  const live = s.sessions.filter((x) => !x.deleted).length

  if (created) return <><h2 style={{ fontSize: 22 }}>Účet je hotový</h2><SaveCode code={created} onDone={() => onDone(true)} /></>

  const enter = async (c) => {
    let keepLocal = true
    if (live > 0 && !s.sync) {
      keepLocal = await ask({ title: 'Co s tréninky v tomhle telefonu?', text: `Je tu ${count(live, 'trénink', 'tréninky', 'tréninků')} bez účtu. Patří ti?`, yes: 'Přidat je k mému účtu', no: 'Nepatří mi, zahodit je' })
      if (keepLocal === null) return null
    } else if (!live) keepLocal = false
    return attach(c, email, { keepLocal })
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    if (!validEmail(email)) return setError('Zkontroluj e-mail, něco v něm chybí.')
    if (mode !== 'login' && password.length < MIN_PASSWORD) return setError(`Heslo potřebuje aspoň ${MIN_PASSWORD} znaků.`)
    setBusy(true)
    let res = mode === 'register' ? await register(email, password) : mode === 'login' ? await login(email, password) : await recover(email, code, password)
    if (res.ok && mode === 'register') { setBusy(false); return setCreated(res.code) }
    if (res.ok) res = await enter(res.code)
    setBusy(false)
    if (!res) return
    if (res.error) return setError(ACCOUNT_ERRORS[res.error] || ACCOUNT_ERRORS.server)
    toast('Přihlášení proběhlo', { icon: 'check' })
    onDone(false)
  }

  return (
    <form onSubmit={submit} noValidate>
      {mode !== 'recover' && <Seg label="Účet" value={mode} onChange={setMode} options={[['register', 'Nový účet'], ['login', 'Přihlásit se']]} />}
      <label className="field"><span>E-mail</span><input className="input" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} /></label>
      {mode === 'recover' && <label className="field"><span>Záchranný kód</span><input className="input num" autoCapitalize="characters" autoComplete="off" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value)} /><small>Appka ho ukázala při registraci. Najdeš ho i v profilu na zařízení, kde je účet přihlášený.</small></label>}
      <Password label={mode === 'recover' ? 'Nové heslo' : 'Heslo'} value={password} onChange={setPassword} auto={mode === 'login' ? 'current-password' : 'new-password'} hint={mode === 'login' ? null : `Aspoň ${MIN_PASSWORD} znaků.`} />
      {error && <p className="note bad" role="alert" style={{ marginTop: 14 }}>{error}</p>}
      <button className="btn primary wide" style={{ marginTop: 18 }} disabled={busy || !email || !password || (mode === 'recover' && !code)}>
        {busy && <i className="spin" />}{{ register: 'Vytvořit účet', login: 'Přihlásit se', recover: 'Nastavit nové heslo' }[mode]}
      </button>
      {mode === 'login' && <button type="button" className="btn wide" style={{ marginTop: 10, background: 'none', color: 'var(--t2)' }} onClick={() => setMode('recover')}>Zapomenuté heslo</button>}
      {mode === 'recover' && <button type="button" className="btn wide" style={{ marginTop: 10, background: 'none', color: 'var(--t2)' }} onClick={() => setMode('login')}>Zpět na přihlášení</button>}
    </form>
  )
}

const syncText = (sync) => {
  if (sync.error) return SYNC_MESSAGES[sync.error] || SYNC_MESSAGES.server
  if (!sync.at) return 'Ukládám…'
  const min = Math.round((Date.now() - sync.at) / 60e3)
  return min < 1 ? 'Uloženo před chvilkou' : min < 60 ? `Uloženo před ${min} min` : `Uloženo ${new Date(sync.at).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: 'numeric', minute: '2-digit' })}`
}

export function AccountPanel() {
  const s = useStore()
  const [sheet, setSheet] = useState(null)
  const [busy, setBusy] = useState(false)
  const [oldP, setOldP] = useState('')
  const [newP, setNewP] = useState('')
  const [error, setError] = useState(null)
  const { sync } = s
  const open = (x) => { setOldP(''); setNewP(''); setError(null); setSheet(x) }

  if (!sync) {
    return (
      <div className="note">
        <b style={{ color: 'var(--t1)' }}>Nejsi v účtu</b><br />S účtem o tréninky nepřijdeš a uvidíš je na všech svých zařízeních.
        <div className="btn-row"><button className="btn primary s" onClick={() => go('ucet')}>Vytvořit účet</button><button className="btn line s" onClick={() => go('ucet/prihlasit')}>Přihlásit se</button></div>
      </div>
    )
  }

  const out = async () => {
    if (!(await ask({ title: 'Odhlásit se?', text: 'Data zůstanou v účtu a z tohohle zařízení zmizí.', yes: 'Odhlásit se' }))) return
    setBusy(true)
    let res = await logout()
    setBusy(false)
    if (res.error && (await ask({ title: 'Poslední změny nejsou uložené', text: 'Účet teď nejde spojit se serverem. Když se odhlásíš, přijdeš o změny od posledního uložení.', yes: 'Odhlásit i tak', no: 'Zůstat', danger: true }))) res = await logout({ force: true })
    if (res.ok) { toast('Odhlášeno'); go('') }
  }
  const change = async () => {
    if (newP.length < MIN_PASSWORD) return setError(`Heslo potřebuje aspoň ${MIN_PASSWORD} znaků.`)
    setBusy(true)
    const res = await changePassword(oldP, newP)
    setBusy(false)
    if (res.error) return setError(ACCOUNT_ERRORS[res.error] || ACCOUNT_ERRORS.server)
    setSheet(null)
    toast('Heslo je změněné', { icon: 'check' })
  }
  const erase = async () => {
    setBusy(true)
    const res = await deleteAccount(oldP)
    setBusy(false)
    if (res.error) return setError(ACCOUNT_ERRORS[res.error] || ACCOUNT_ERRORS.server)
    setSheet(null)
    toast('Účet je smazaný, data zůstala v telefonu')
  }

  return (
    <>
      <div className="row" style={{ cursor: 'default' }}>
        <span className={`badge-icon ${sync.error ? 'bad' : 'ok'}`}><Icon name="cloud" /></span>
        <span className="grow"><b style={{ overflowWrap: 'anywhere' }}>{sync.email}</b><small>{syncText(sync)}</small></span>
        <button className="btn s" disabled={busy} onClick={async () => { setBusy(true); const r = await syncNow(); setBusy(false); if (r === 'ok') { setSync({ ...sync, at: Date.now(), error: null }); toast('Uloženo', { icon: 'check' }) } }}>{busy ? <i className="spin" /> : 'Uložit teď'}</button>
      </div>
      <ul className="list" style={{ borderTop: '1px solid var(--line)' }}>
        <li><button className="row" onClick={() => open('code')}><Icon name="lock" /><span className="grow">Záchranný kód</span><Icon name="right" size={18} /></button></li>
        <li><button className="row" onClick={() => open('password')}><Icon name="edit" /><span className="grow">Změnit heslo</span><Icon name="right" size={18} /></button></li>
        <li><button className="row" onClick={out}><Icon name="exit" /><span className="grow">Odhlásit se</span></button></li>
        <li><button className="row" style={{ color: 'var(--bad)' }} onClick={() => open('delete')}><Icon name="trash" /><span className="grow">Smazat účet</span></button></li>
      </ul>
      <Sheet open={sheet === 'code'} onClose={() => setSheet(null)} title="Záchranný kód">
        <p className="muted" style={{ marginBottom: 14 }}>S ním nastavíš nové heslo, když to staré zapomeneš. Nikomu ho neposílej, otevírá všechna tvoje data.</p>
        <CodeBox code={sync.code} />
      </Sheet>
      <Sheet open={sheet === 'password'} onClose={() => setSheet(null)} title="Změnit heslo">
        <form onSubmit={(e) => { e.preventDefault(); change() }}>
          <input type="email" autoComplete="username" value={sync.email} readOnly hidden />
          <Password label="Současné heslo" value={oldP} onChange={setOldP} auto="current-password" />
          <Password label="Nové heslo" value={newP} onChange={setNewP} auto="new-password" hint={`Aspoň ${MIN_PASSWORD} znaků.`} />
          {error && <p className="note bad" role="alert" style={{ marginTop: 14 }}>{error}</p>}
          <button className="btn primary wide" style={{ marginTop: 18 }} disabled={busy || !oldP || !newP}>{busy && <i className="spin" />}Změnit heslo</button>
        </form>
      </Sheet>
      <Sheet open={sheet === 'delete'} onClose={() => setSheet(null)} title="Smazat účet">
        <form onSubmit={(e) => { e.preventDefault(); erase() }}>
          <p className="muted">Účet i data na serveru se nenávratně smažou. V tomhle zařízení tréninky zůstanou.</p>
          <Password label="Heslo pro potvrzení" value={oldP} onChange={setOldP} auto="current-password" />
          {error && <p className="note bad" role="alert" style={{ marginTop: 14 }}>{error}</p>}
          <button className="btn danger wide" style={{ marginTop: 18 }} disabled={busy || !oldP}>{busy && <i className="spin" />}Smazat účet</button>
        </form>
      </Sheet>
    </>
  )
}

export default function AccountScreen({ path }) {
  return (
    <main className="screen bare">
      <header>
        <button className="icon-btn" onClick={() => go('profil')} aria-label="Zpět" style={{ marginLeft: -10 }}><Icon name="left" /></button>
        <h1 style={{ flex: 1 }}>Účet</h1>
      </header>
      <AccountForm mode={path[0] === 'prihlasit' ? 'login' : 'register'} onDone={() => go('')} />
    </main>
  )
}
