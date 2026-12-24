export const metadata = { title: 'Stránka nenalezena' }

export default function NotFound() {
  return (
    <main className="screen bare" style={{ minHeight: '100dvh', display: 'grid', alignContent: 'center' }}>
      <h1>Tahle stránka tu není</h1>
      <p className="muted" style={{ margin: '10px 0 22px' }}>Odkaz je nejspíš starý nebo neúplný.</p>
      <a className="btn primary" href="/">Na úvodní stránku</a>
    </main>
  )
}
