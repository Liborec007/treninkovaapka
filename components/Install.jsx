'use client'
import { useEffect, useState } from 'react'
import { native } from '@/lib/native.js'
import { dismiss, useStore } from '@/lib/store.js'
import { Icon, Sheet } from './ui.jsx'

let promptEvent = null
const subs = new Set()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptEvent = e; subs.forEach((f) => f()) })
  window.addEventListener('appinstalled', () => { promptEvent = null; subs.forEach((f) => f()) })
}

export function useInstall() {
  const [, tick] = useState(0)
  const [env, setEnv] = useState(null)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    subs.add(f)
    const ua = navigator.userAgent
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
    setEnv({ installed: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!native(), ios, android: /Android/.test(ua) })
    return () => subs.delete(f)
  }, [])
  return { env, canPrompt: !!promptEvent, prompt: async () => { await promptEvent?.prompt(); promptEvent = null; tick((n) => n + 1) } }
}

export function InstallHelp({ open, onClose, ios }) {
  const steps = ios
    ? [['share', 'Otevři appku v Safari a klepni na Sdílet', 'Čtvereček se šipkou nahoru. V novějším iPhonu je schovaný pod třemi tečkami.'], ['plus', 'Vyber Přidat na plochu', 'V nabídce je potřeba sjet kousek níž.'], ['check', 'Potvrď Přidat', 'Ikona se objeví mezi ostatními appkami.']]
    : [['more', 'Otevři nabídku prohlížeče', 'Tři tečky vpravo nahoře.'], ['phone', 'Vyber Přidat na plochu nebo Nainstalovat', 'Název se liší podle prohlížeče.'], ['check', 'Potvrď', 'Ikona se objeví mezi ostatními appkami.']]
  return (
    <Sheet open={open} onClose={onClose} title={ios ? 'Appka na ploše iPhonu' : 'Appka na ploše telefonu'}>
      <ol className="list">{steps.map(([icon, a, b]) => <li key={a} className="row"><span className="badge-icon"><Icon name={icon} /></span><span className="grow"><b>{a}</b><small>{b}</small></span></li>)}</ol>
      <p className="note" style={{ marginTop: 14 }}>Z plochy běží přes celou obrazovku a funguje i bez signálu.{ios ? ' iPhone jí dá vlastní úložiště, takže se v ní znovu přihlas ke svému účtu. Bez účtu by začínala prázdná.' : ''}</p>
    </Sheet>
  )
}

export function InstallCard() {
  const s = useStore()
  const { env, canPrompt, prompt } = useInstall()
  const [help, setHelp] = useState(false)
  if (!env || env.installed || s.dismissed.instalace || !(env.ios || env.android)) return null
  return (
    <section style={{ marginTop: 14 }}>
      <div className="note" style={{ display: 'flex', alignItems: 'center', gap: 12, paddingRight: 6 }}>
        <Icon name="phone" style={{ flex: 'none' }} />
        <button className="link" style={{ flex: 1, textAlign: 'left', margin: 0 }} onClick={() => (canPrompt ? prompt() : setHelp(true))}>Přidat appku na plochu telefonu</button>
        <button className="icon-btn" style={{ margin: '-8px 0' }} aria-label="Skrýt" onClick={() => dismiss('instalace')}><Icon name="x" size={18} /></button>
      </div>
      <InstallHelp open={help} onClose={() => setHelp(false)} ios={env.ios} />
    </section>
  )
}
