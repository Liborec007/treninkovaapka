'use client'
import { useState } from 'react'
import { ENVS } from '@/lib/exercises.js'
import { planFromTemplate, rankTemplates } from '@/lib/templates.js'
import { finishOnboarding, saveProfile, setPlan, useStore } from '@/lib/store.js'
import { go, Icon, Logo, Ramp, Seg, Sheet } from './ui.jsx'
import { AccountForm, SaveCode } from './Account.jsx'
import { AiPlanForm, GOALS, LEVELS, TemplateCard, useAiResult } from './Plan.jsx'

const TITLE = { register: 'Vytvoř si účet', login: 'Vítej zpátky', recover: 'Nové heslo' }
const ENV_ICON = { g: 'dumbbell', h: 'home', o: 'tree' }

export default function Onboarding() {
  const s = useStore()
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState(null)
  const [ai, setAi] = useState(false)
  const aiDone = useAiResult()
  // Kdo přišel přes odkaz na Garmin, dostane plán s ním, výběr plánu se přeskočí
  const finish = (to = '') => { finishOnboarding(); go(to) }
  const top = (
    <header style={{ marginBottom: 26 }}>
      <Ramp total={4} done={step + 1} from={35} style={{ height: 40, width: 104 }} />
      {step > (s.sync ? 1 : 0) && <button className="link" onClick={() => setStep(step - 1)}>Zpět</button>}
    </header>
  )

  // Účet už existuje, jen zbývá uložit kód a odpovědět na pár otázek. Platí i po znovuotevření appky.
  if (step === 0 && s.sync && mode !== 'login' && mode !== 'recover') {
    return (
      <main className="screen bare">
        <header><Logo href="/" /></header>
        <h1 style={{ marginTop: 26 }}>Účet je hotový</h1>
        <SaveCode code={s.sync.code} onDone={() => setStep(1)} />
      </main>
    )
  }
  if (step === 0) {
    return (
      <main className="screen bare">
        <header><Logo href="/" /></header>
        <h1 style={{ marginTop: 26 }}>{TITLE[mode] || 'Pojď trénovat'}</h1>
        {!mode && <p className="muted" style={{ margin: '10px 0 26px', fontSize: 17 }}>Zapisuj série, sleduj rekordy a nech si poradit, kolik naložit příště.</p>}
        {mode ? (
          <div style={{ marginTop: 18 }}><AccountForm mode={mode} onMode={setMode} onDone={(isNew) => (isNew ? setStep(1) : finish())} />
            {mode !== 'recover' && <button className="btn wide" style={{ marginTop: 10, background: 'none', color: 'var(--t2)' }} onClick={() => setMode(null)}>Zpět</button>}</div>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            <button className="btn primary wide" onClick={() => setMode('register')}>Vytvořit účet</button>
            <button className="btn wide" onClick={() => setMode('login')}>Už účet mám</button>
            <button className="btn wide" style={{ background: 'none', color: 'var(--t2)' }} onClick={() => setStep(1)}>Vyzkoušet bez účtu</button>
          </div>
        )}
      </main>
    )
  }
  if (step === 1) {
    return (
      <main className="screen bare">
        {top}
        <h1>Kde budeš trénovat?</h1>
        <div className="pick" style={{ marginTop: 20 }}>
          {Object.entries(ENVS).map(([k, v]) => <button key={k} onClick={() => { saveProfile({ env: k }); setStep(2) }}><span className="badge-icon ok"><Icon name={ENV_ICON[k]} /></span><span><b>{v.name}</b><small>{v.desc}</small></span></button>)}
        </div>
      </main>
    )
  }
  if (step === 2) {
    return (
      <main className="screen bare">
        {top}
        <h1>Co je tvůj cíl?</h1>
        <div className="chips" style={{ marginTop: 20 }}>{GOALS.map(([k, v]) => <button key={k} className="chip" aria-pressed={s.profile.goal === k} onClick={() => saveProfile({ goal: k })}>{v}</button>)}</div>
        <div className="field" style={{ marginTop: 26 }}><span>Zkušenosti s cvičením</span><Seg label="Zkušenosti" value={s.profile.level} options={LEVELS} onChange={(level) => saveProfile({ level })} /></div>
        <label className="field" style={{ marginTop: 26 }}><span>Jméno <small>nepovinné</small></span><input className="input" defaultValue={s.profile.name} maxLength={40} autoComplete="given-name" onBlur={(e) => saveProfile({ name: e.target.value.trim() })} /></label>
        <button className="btn primary wide" style={{ marginTop: 28 }} onClick={() => (sessionStorage.getItem('garmin') ? finish() : setStep(3))}>Pokračovat</button>
      </main>
    )
  }
  return (
    <main className="screen bare">
      {top}
      <h1>Vyber si plán</h1>
      <p className="muted" style={{ margin: '8px 0 18px' }}>Kdykoli ho změníš nebo upravíš.</p>
      <button className="btn ai wide" onClick={() => setAi(true)}><Icon name="spark" />Navrhnout plán od AI</button>
      <h2 style={{ fontSize: 18, margin: '26px 0 12px' }}>Nebo hotový</h2>
      {rankTemplates(s.profile).filter((t) => t.env === s.profile.env).map((t) => <TemplateCard key={t.id} t={t} onClick={() => { setPlan(planFromTemplate(t, s.profile.level)); finish() }} />)}
      <button className="btn wide" style={{ marginTop: 14 }} onClick={() => finish()}>Zatím bez plánu</button>
      <Sheet open={ai} onClose={() => setAi(false)} title="Plán od AI">{ai && <AiPlanForm onDone={aiDone} />}</Sheet>
    </main>
  )
}
