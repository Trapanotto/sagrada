import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** The bundle of the coarsest cells. It is needed for every first picture. */
function rootBundle() {
  const b = gunzipSync(readFileSync('public/world/tree.bin'))
  const at = b.length - b.readInt32LE(4) * 10 // the names close the directory
  return `world/${b.toString('latin1', at, at + 10)}.bin`
}
/** Files with fixed names carry their content hash as a query, so that releases never mix. */
const fixed = ['world/tree.bin', 'world/nav.bin', ...readdirSync('public/surface').map((f) => 'surface/' + f)]
const present = existsSync('public/world/tree.bin')
const assets = present ? fixed.reduce((h, f) => h.update(readFileSync('public/' + f)), createHash('sha256')).digest('hex').slice(0, 10) : 'none'

function visit(): Plugin {
  let out = 'dist'
  return {
    name: 'visit',
    configResolved(c) { out = c.build.outDir },
    transformIndexHtml: (html) => html.replace('<!-- preload -->', present ? [`world/tree.bin?v=${assets}`, `world/nav.bin?v=${assets}`, rootBundle()].map((f) => `<link rel="preload" href="./${f}" as="fetch" crossorigin />`).join('\n    ') : ''),
    closeBundle() {
      // The worker knows every file of this release by name and content. Large pictures are left to those who use them.
      const plain = ['index.html', 'app.webmanifest', rootBundle(), ...readdirSync(join(out, 'assets')).map((f) => 'assets/' + f)]
      const small = fixed.filter((f) => !f.endsWith('-l.webp'))
      const version = createHash('sha256').update(assets)
      for (const f of plain) version.update(readFileSync(join(out, f)))
      const shell = ['./', ...plain.slice(1), ...small.map((f) => `${f}?v=${assets}`)]
      writeFileSync(join(out, 'sw.js'), `const release = ${JSON.stringify({ version: version.digest('hex').slice(0, 12), shell })}\n` + readFileSync('src/sw.js', 'utf8'))
    },
  }
}

export default defineConfig({
  base: './',
  define: { __ASSETS__: JSON.stringify(assets) },
  plugins: [visit()],
  worker: { format: 'es' },
  build: { target: 'es2022', modulePreload: { polyfill: false } },
})
