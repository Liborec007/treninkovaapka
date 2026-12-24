'use client'
import { useState } from 'react'
import { finishOnboarding, useStore } from '@/lib/store.js'
import { go, Logo } from './ui.jsx'
import { AccountForm, SaveCode } from './Account.jsx'

const TITLE = { register: 'Vytvoř si účet', login: 'Vítej zpátky', recover: 'Nové heslo' }

// První spuštění: účet, záchranný kód a hned do appky. Na nic dalšího se neptá.
export default function Onboarding() {
  const s = useStore()
  const [mode, setMode] = useState(null)
  // Kdo přišel přes odkaz na Garmin, dostane se na něj hned po dokončení
  const finish = () => { finishOnboarding(); go('') }

  // Účet už existuje, jen zbývá uložit kód. Platí i po znovuotevření appky.
  if (s.sync && mode !== 'login' && mode !== 'recover') {
    return (
      <main className="screen bare">
        <header><Logo href="/" /></header>
        <h1 style={{ marginTop: 26 }}>Účet je hotový</h1>
        <SaveCode code={s.sync.code} onDone={finish} />
      </main>
    )
  }
  return (
    <main className="screen bare">
      <header><Logo href="/" /></header>
      <h1 style={{ marginTop: 26 }}>{TITLE[mode] || 'Pojď trénovat'}</h1>
      {!mode && <p className="muted" style={{ margin: '10px 0 26px', fontSize: 17 }}>Napiš cvik, kila a opakování. Appka si to pamatuje a řekne ti, kolik dát příště.</p>}
      {mode ? (
        <div style={{ marginTop: 18 }}><AccountForm mode={mode} onMode={setMode} onDone={(isNew) => !isNew && finish()} />
          {mode !== 'recover' && <button className="btn wide" style={{ marginTop: 10, background: 'none', color: 'var(--t2)' }} onClick={() => setMode(null)}>Zpět</button>}</div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          <button className="btn primary wide" onClick={() => setMode('register')}>Vytvořit účet</button>
          <button className="btn wide" onClick={() => setMode('login')}>Už účet mám</button>
          <button className="btn wide" style={{ background: 'none', color: 'var(--t2)' }} onClick={finish}>Vyzkoušet bez účtu</button>
        </div>
      )}
    </main>
  )
}
