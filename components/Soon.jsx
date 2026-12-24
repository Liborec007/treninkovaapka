import styles from './soon.module.css'

// Úvodní stránka před spuštěním. Vzhled zůstává, jaký byl, jen bez formuláře na e-maily, který neměl kam ukládat.
export default function Soon() {
  return (
    <main className={styles.page}>
      <div className={styles.bars} aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <h1 className={styles.brand}>Trénink<em>ová</em>Appka</h1>
      <p className={styles.sub}>Tvůj AI fitness partner</p>
      <p className={styles.coming}>Coming soon</p>
      <p className={styles.headline}>Chceš změnit svůj život?<br />Začni <em>tréninkem</em>.</p>
      <p className={styles.desc}>Chytrá appka, která hlídá tvou progresi, doporučuje váhy a nedovolí ti stagnovat. S AI koučem budeš silnější každý týden.</p>
      <p className={styles.foot}>Spouštíme brzy</p>
    </main>
  )
}
