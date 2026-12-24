'use client'
import { Component, useEffect, useState } from 'react'
import { clock } from '@/lib/dates.js'
import { exerciseMap, fallbackExercise } from '@/lib/exercises.js'
import { native } from '@/lib/native.js'
import { saveSettings, useStore } from '@/lib/store.js'
import { startSync } from '@/lib/sync.js'
import { checkBox, sendToBox } from '@/lib/box.js'
import { garminNow } from '@/lib/connect.js'
import { healthNow } from '@/lib/phone.js'
import { count } from '@/lib/format.js'
import { ask, go, Hosts, Icon, Logo, Mark, toast, useHash, useNow } from './ui.jsx'
import { CardioSheet } from './cardio.jsx'
import { StartSheet } from './Start.jsx'
import AccountScreen from './Account.jsx'
import Garmin from './Garmin.jsx'
import Watches from './Watches.jsx'
import Home from './Home.jsx'
import Onboarding from './Onboarding.jsx'
import Plan from './Plan.jsx'
import Profile from './Profile.jsx'
import Progress from './Progress.jsx'
import Quick from './Quick.jsx'
import SimpleHome from './Simple.jsx'
import Summary from './Summary.jsx'
import Workout from './Workout.jsx'

const TABS = [['', 'home', 'Domů'], ['plan', 'plan', 'Plán'], null, ['pokrok', 'bars', 'Pokrok'], ['profil', 'user', 'Profil']]
const SIMPLE_TABS = [TABS[0], TABS[3], TABS[4]]

function Running({ active }) {
  const now = useNow(1000)
  return <a className="running" href="#/trenink"><Icon name={active.past ? 'edit' : 'timer'} />{active.past ? 'Rozepsaný trénink' : 'Trénink běží'}<span className="num">{active.past ? '' : clock((now - active.start) / 1000)}</span><Icon name="right" size={18} /></a>
}

// Když se obrazovka rozbije, zbytek appky funguje dál a data zůstávají v telefonu
class Guard extends Component {
  state = { broken: false }
  static getDerivedStateFromError = () => ({ broken: true })
  componentDidUpdate(prev) {
    if (this.state.broken && prev.at !== this.props.at) this.setState({ broken: false })
  }
  render() {
    if (!this.state.broken) return this.props.children
    return (
      <main className="screen bare">
        <h1>Tady se něco pokazilo</h1>
        <p className="muted" style={{ margin: '10px 0 22px' }}>Tréninky máš dál uložené v telefonu.</p>
        <button className="btn primary" onClick={() => { location.hash = '#/'; location.reload() }}>Načíst appku znovu</button>
      </main>
    )
  }
}

let askedForAlarm = false

function useTheme(mode) {
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const light = mode === 'light' || (mode === 'auto' && mq.matches)
      document.documentElement.dataset.theme = light ? 'light' : 'dark'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f2f5f3' : '#0a0a0f')
      native()?.theme(light)
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [mode])
}

function Shell() {
  const s = useStore()
  const hash = useHash()
  const [start, setStart] = useState(false)
  const [cardio, setCardio] = useState(null)
  const [tab, ...path] = hash.split('/')
  useTheme(s.settings.theme)

  useEffect(() => startSync(), [])
  // Nové aktivity z hodinek si appka vyzvedne při otevření
  useEffect(() => {
    if (!s.settings.box && !s.settings.health && !s.settings.garminKey) return
    const look = async () => {
      if (document.visibilityState !== 'visible') return
      const got = [await checkBox(), await healthNow(), await garminNow()]
      const n = got.reduce((a, r) => a + (r && !r.error ? r.added + r.paired : 0), 0)
      if (n) toast(`Z hodinek ${n === 1 ? 'přibyla' : 'přibylo'}: ${count(n, 'aktivita', 'aktivity', 'aktivit')}`, { icon: 'check' })
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [s.settings.box, s.settings.health, s.settings.garminKey])
  // Odkaz na napojení počká, než se dokončí přihlášení
  useEffect(() => {
    if (!s.onboarded) { if (tab === 'garmin' && path[0]) sessionStorage.setItem('garmin', path[0]); return }
    const code = sessionStorage.getItem('garmin')
    if (code && tab !== 'ucet') { sessionStorage.removeItem('garmin'); go(`garmin/${code}`) }
  }, [s.onboarded, tab])
  useEffect(() => { window.scrollTo(0, 0) }, [tab, path[0] === 'upravit' ? 'upravit' : tab === 'zaznam' ? path[0] : ''])
  useEffect(() => { if (s.sessions.length || s.active) navigator.storage?.persist?.() }, [s.sessions.length > 0, !!s.active])

  // Konec pauzy ohlásí telefon sám, i když je appka na pozadí nebo zhasne displej
  const restEnd = s.active?.restEnd
  useEffect(() => {
    if (!native()) return
    const it = s.active?.items[s.active.focus]
    const body = it ? `Na řadě je ${(exerciseMap(s.custom)[it.ex] || fallbackExercise(it.ex)).n}` : ''
    native().restAlarm(s.settings.alarm ? restEnd : null, body).then(async (state) => {
      if (state === 'no') return saveSettings({ alarm: false })
      if (state !== 'exact' || askedForAlarm) return
      askedForAlarm = true
      const yes = await ask({ title: 'Ohlásit konec pauzy?', text: 'I když bude telefon v kapse. Android k tomu potřebuje povolit Budíky a připomenutí, otevřu ti to nastavení.', yes: 'Otevřít nastavení', no: 'Teď ne' })
      if (!yes || !(await native().allowAlarm())) saveSettings({ alarm: false })
    })
  }, [restEnd, s.settings.alarm])

  if (!s.onboarded) return <><Onboarding /><Hosts /></>

  const { simple } = s.settings
  const full = tab === 'trenink' || tab === 'souhrn' || tab === 'zaznam' || tab === 'ucet' || tab === 'garmin' || tab === 'hodinky'
  const screen = {
    trenink: () => (simple || s.active?.past ? <Quick /> : <Workout />),
    souhrn: () => <Summary id={path[0]} fresh />,
    zaznam: () => <Summary id={path[0]} />,
    ucet: () => <AccountScreen path={path} />,
    garmin: () => <Garmin path={path} />,
    hodinky: () => <Watches path={path} />,
    plan: () => <Plan path={path} onCardio={setCardio} />,
    pokrok: () => <Progress path={path} />,
    profil: () => <Profile />,
  }[tab] || (() => (simple ? <SimpleHome onCardio={setCardio} /> : <Home onCardio={setCardio} onStart={() => setStart(true)} />))

  return (
    <div className={`app ${full ? '' : 'with-nav'}`}>
      {!full && (
        <nav className={`nav ${simple ? 'three' : ''}`} aria-label="Hlavní">
          <div className="brand"><Logo /></div>
          {(simple ? SIMPLE_TABS : TABS).map((t) => t ? (
            <a key={t[0]} href={`#/${t[0]}`} aria-current={tab === t[0] || (t[0] === '' && !['plan', 'pokrok', 'profil'].includes(tab)) ? 'page' : undefined}><Icon name={t[1]} size={24} />{t[2]}</a>
          ) : (
            <button key="go" className="go" onClick={() => (s.active ? go('trenink') : setStart(true))}><span><Icon name="dumbbell" size={25} /></span>Trénovat</button>
          ))}
        </nav>
      )}
      <Guard at={hash}>{screen()}</Guard>
      {!full && s.active && !(simple && !['plan', 'pokrok', 'profil'].includes(tab)) && <Running active={s.active} />}
      <StartSheet open={start} onClose={() => setStart(false)} onCardio={setCardio} />
      <CardioSheet open={!!cardio} onClose={() => setCardio(null)} init={cardio} />
      <Hosts />
    </div>
  )
}

export default function App() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(true)
    globalThis.treninkovaAppka = { posli: sendToBox }
    if (!native() && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])
  return ready ? <Guard><Shell /></Guard> : <div className="boot"><Mark size={72} /><span className="sr">Načítám appku</span></div>
}
