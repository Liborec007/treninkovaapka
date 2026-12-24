import { EXERCISES } from '@/lib/exercises.js'
import { PHASES, racePlan, raceWeeks } from '@/lib/race.js'
import DemoSet from './DemoSet.jsx'
import { Logo } from './ui.jsx'
import styles from './landing.module.css'

const SCREENS = [
  ['domu', 'Jsem v posilovně', 'Jedno velké tlačítko. Pod ním vidíš, jestli tělo stíhá, a kolik u kterého cviku dát.'],
  ['trenink', 'Cvik, kila, opakování', 'Stačí napsat „benč 60x8“. Další série je jedno klepnutí a pauza se odpočítá sama.'],
  ['pokrok', 'Jestli to někam vede', 'Vývoj každého cviku, rekordy a celá historie.'],
]
const FACTS = [
  ['Nemusíš mít signál', 'Zapisuje i ve sklepě bez internetu. Zálohu dožene, až se připojí.'],
  [`${EXERCISES.length} cviků s radou k technice`, 'Posilovna, doma i venkovní hřiště. Vlastní cvik si přidáš.'],
  ['Hlídá únavu i stagnaci', 'Když hodinky ukážou přetížení, řekne ti míň. Když stojíš na místě, poradí, co změnit.'],
  ['Poradí AI kouč', 'Sestaví plán podle dnů a času, co máš, a zhodnotí poslední týdny.'],
  ['Nevíš, co je to za stroj?', 'Vyfoť ho. Appka navrhne cvik a rovnou ho přidá do tréninku.'],
  ['Tvoje čísla zůstanou tvoje', 'Záloha se šifruje už v telefonu. Na serveru ji nepřečteme ani my. Kdykoli si všechno stáhneš do Excelu.'],
]

// Skutečný plán přípravy, žádná ilustrace: minuty tréninku v každém z 34 týdnů
const weeks = raceWeeks(racePlan({ kind: 'beast', date: '2027-06-19', start: '2026-10-26' }, 'intermediate'), 90)
const top = Math.max(...weeks.map((w) => w.min))
const phases = Object.entries(PHASES).map(([k, p]) => ({ k, ...p, n: weeks.filter((w) => w.phase === k).length })).filter((p) => p.short && p.n)

export default function Landing() {
  return (
    <div className={styles.page}>
      <header className={styles.top}><Logo href="/" /><a className="btn s" href="/app">Otevřít appku</a></header>

      <main>
        <section className={styles.hero}>
          <div>
            <h1>Zapiš sérii. Appka řekne, kolik příště.</h1>
            <p>Tréninkový deník pro posilovnu, běh i přípravu na závod. Drží plán, hlídá postup a nenechá tě měsíce zvedat totéž.</p>
            <a className="btn primary" href="/app">Začít trénovat</a>
          </div>
          <DemoSet />
        </section>

        <section className={styles.screens} tabIndex={0} aria-label="Ukázky appky">
          {SCREENS.map(([img, h, p]) => (
            <figure key={img}>
              <div><img src={`/uvod/${img}.webp`} width="780" height="1480" alt="" loading="lazy" /></div>
              <figcaption><h2>{h}</h2><p>{p}</p></figcaption>
            </figure>
          ))}
        </section>

        <section className={styles.race}>
          <div>
            <h2>Příprava na závod, která ví, kolik zbývá týdnů</h2>
            <p>Vyber Sprint, Super nebo Beast a den závodu. Appka rozpočítá posilovnu, běhy, úchop i nošení tak, aby forma přišla ten správný den. Na konci každé části ubere a přidá test, na kterém poznáš, jestli to funguje.</p>
          </div>
          <div className={styles.weeks} role="img" aria-label={`Příprava na závod typu Beast, ${weeks.length} týdnů. Týdny mají od ${Math.min(...weeks.map((w) => w.min))} do ${top} minut tréninku.`}>
            <div className={styles.bars}>{weeks.map((w) => <i key={w.no} data-phase={w.phase} style={{ height: `${(w.min / top) * 100}%` }} />)}</div>
            <div className={styles.legend}>{phases.map((p) => <span key={p.k} data-phase={p.k} style={{ flexGrow: p.n }}>{p.short}</span>)}<b>Závod</b></div>
          </div>
        </section>

        <section className={styles.facts}>
          {FACTS.map(([h, p]) => <div key={h}><h3>{h}</h3><p>{p}</p></div>)}
        </section>

        <section className={styles.end}>
          <h2>První trénink zapíšeš za minutu</h2>
          <p>Funguje v prohlížeči telefonu i počítače. Přidáš si ji na plochu a chová se jako každá jiná appka.</p>
          <a className="btn primary" href="/app">Začít trénovat</a>
        </section>
      </main>

      <footer className={styles.foot}><span>TréninkováAppka</span><a href="/soukromi">Soukromí a podmínky</a></footer>
    </div>
  )
}
