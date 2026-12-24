// Složí appku do složky www, odkud ji Capacitor přibalí do Android a iPhone projektu
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')
const out = path.join(here, 'www')
const site = process.env.SITE || 'https://www.treninkovaapka.cz'
createRequire(path.join(root, 'package.json')).resolve('react') // web musí mít nainstalované balíčky

await rm(out, { recursive: true, force: true })
await mkdir(out)
await build({
  entryPoints: { app: path.join(here, 'src/main.jsx'), styl: path.join(here, 'src/styl.css') },
  outdir: out,
  bundle: true,
  splitting: true,
  format: 'esm',
  jsx: 'automatic',
  minify: true,
  target: ['es2022', 'safari16.4', 'chrome111'],
  alias: { '@': root },
  nodePaths: [path.join(root, 'node_modules')],
  loader: { '.woff2': 'file' },
  assetNames: 'pisma/[name]-[hash]',
  define: {
    'process.env.NODE_ENV': '"production"',
    'process.env.NEXT_PUBLIC_SITE': JSON.stringify(site),
    'process.env.SELFTEST': JSON.stringify(process.env.SELFTEST || ''),
  },
  logLevel: 'info',
})
const layout = await readFile(path.join(root, 'app/layout.js'), 'utf8')
const theme = layout.match(/const theme = `([^`]+)`/)[1].replace("location.pathname.indexOf('/app')===0", 'true')
await writeFile(
  path.join(out, 'index.html'),
  `<!doctype html>
<html lang="cs" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0a0a0f">
<meta name="format-detection" content="telephone=no">
<title>TréninkováAppka</title>
<script>${theme}</script>
<link rel="stylesheet" href="styl.css">
</head>
<body><div id="app"></div><script type="module" src="app.js"></script></body>
</html>
`
)
await cp(path.join(root, 'public/favicon.svg'), path.join(out, 'favicon.svg'))
