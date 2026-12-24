export default function robots() {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/nahled'] }, sitemap: 'https://www.treninkovaapka.cz/sitemap.xml' }
}
