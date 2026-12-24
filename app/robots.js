export default function robots() {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/nahled', '/pomocnik'] }, sitemap: 'https://www.treninkovaapka.cz/sitemap.xml' }
}
