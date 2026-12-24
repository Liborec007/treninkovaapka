import '@fontsource-variable/dm-sans/opsz.css'
import '@fontsource-variable/jetbrains-mono/index.css'
import './globals.css'

const title = 'TréninkováAppka'
const description = 'Napiš cvik, kila a opakování. Appka si to pamatuje, hlídá únavu z hodinek a řekne ti, kolik dát příště. Funguje i bez signálu.'

export const metadata = {
  metadataBase: new URL('https://www.treninkovaapka.cz'),
  title: { default: `${title}: tréninkový deník, který radí`, template: `%s | ${title}` },
  description,
  applicationName: title,
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, title, statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
  openGraph: { title, description, url: '/', siteName: title, locale: 'cs_CZ', type: 'website', images: [{ url: '/og.png', width: 1200, height: 630 }] },
}

export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0a0a0f' }

// Vzhled se nastaví ještě před prvním vykreslením, aby světlý režim neproblikl tmou
const theme = `try{if(location.pathname.indexOf('/app')===0){var t=(JSON.parse(localStorage.getItem('treninkovaapka:v1'))||{}).settings;t=t&&t.theme||'auto';if(t==='light'||t==='auto'&&matchMedia('(prefers-color-scheme: light)').matches)document.documentElement.dataset.theme='light'}}catch(e){}`

export default function RootLayout({ children }) {
  return (
    <html lang="cs" data-theme="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: theme }} />
      </head>
      <body>{children}</body>
    </html>
  )
}
