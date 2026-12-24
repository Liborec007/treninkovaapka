export default function sitemap() {
  return ['/', '/soukromi'].map((p) => ({ url: `https://www.treninkovaapka.cz${p}` }))
}
