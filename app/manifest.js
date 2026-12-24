export default function manifest() {
  return {
    id: '/app',
    name: 'TréninkováAppka',
    short_name: 'Trénink',
    description: 'Tréninkový deník, který radí, kolik naložit příště.',
    lang: 'cs',
    start_url: '/app',
    scope: '/app',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0a0a0f',
    theme_color: '#0a0a0f',
    categories: ['health', 'fitness', 'sports'],
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
