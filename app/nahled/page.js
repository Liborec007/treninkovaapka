import Landing from '@/components/Landing.jsx'

// Nová úvodní stránka, zatím schovaná. Až se appka zveřejní, patří do app/page.js místo <Soon />.
export const metadata = { title: { absolute: 'TréninkováAppka: tréninkový deník, který radí' }, robots: { index: false, follow: false } }

export default function Page() {
  return <Landing />
}
