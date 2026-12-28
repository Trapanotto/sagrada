// Build the offline file list from the finished Vite output, including worker chunks.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, sep } from 'node:path'

const worker = readFileSync('scripts/worker.js', 'utf8')
const hash = createHash('sha256').update(worker)
const sizes = {}
const html = readFileSync('dist/tour.html', 'utf8')
function visit(dir = '') {
  for (const file of readdirSync(join('dist', dir), { withFileTypes: true })) {
    const path = join(dir, file.name)
    if (file.isDirectory()) {
      visit(path)
      continue
    }
    if (path === 'sw.js') continue
    const bytes = readFileSync(join('dist', path))
    const name = path.split(sep).join('/')
    sizes[name] = bytes.length
    hash.update(name).update(bytes)
  }
}
visit()
const full = Object.keys(sizes)
const basic = full.filter(
  (path) =>
    path === 'tour.html' ||
    html.includes('./' + path) ||
    path.startsWith('gallery/') ||
    path.startsWith('walks/stops/') ||
    path.startsWith('icon-'),
)
if (
  basic.filter((path) => path.startsWith('gallery/')).length !== 30 ||
  basic.some((path) => path.startsWith('assets/three-'))
)
  throw Error('Invalid 2D bundle')
const packages = { basic, full }
const bytes = Object.fromEntries(
  Object.entries(packages).map(([mode, items]) => [mode, items.reduce((n, p) => n + sizes[p], 0)]),
)
if (bytes.basic > 6000000 || bytes.full > 52000000)
  throw Error('Offline budget exceeded: ' + JSON.stringify(bytes))
const version = hash.digest('hex').slice(0, 16)
writeFileSync('dist/sw.js', 'const release=' + JSON.stringify({ packages, bytes, version }) + ';\n' + worker)
console.log('Offline packages', bytes, version)
