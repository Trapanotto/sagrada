import { freeMouse } from '../tests/mouse.mjs'
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { appendFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
const blender =
  process.env.BLENDER_PATH ||
  (existsSync('.local/blender-4.5.9-windows-x64/blender.exe')
    ? '.local/blender-4.5.9-windows-x64/blender.exe'
    : 'blender')
function runBlender(script, options = [], env = {}) {
  const proc = spawnSync(
    blender,
    ['-b', '-t', '8', '--factory-startup', ...options, '--python-exit-code', '1', '-P', 'blender/' + script],
    { stdio: 'inherit', env: { ...process.env, ...env } },
  )
  if (proc.error) throw proc.error
  if (proc.status !== 0) throw Error('Blender ' + script + ' ' + proc.status)
}
const bake = process.argv.includes('--bake')
if (bake) {
  runBlender('export.py', ['blender/Portal.blend'])
  runBlender('export_fronts.py', ['blender/Fronts.blend'])
  runBlender('bake_family.py', ['blender/Familia.blend'])
}
const folder = '.local/comparison/'
const output = 'docs/vergleich/'
mkdirSync(folder, { recursive: true })
mkdirSync(output, { recursive: true })
const webOnly = process.argv.includes('--web')
const server = await createServer({
  server: { host: '127.0.0.1', port: 5178, hmr: false, open: false },
  plugins: [
    {
      name: 'camera',
      configureServer(server) {
        server.middlewares.use('/camera.html', (_, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><link rel="icon" href="data:,"><title>Kamera</title>')
        })
      },
    },
  ],
})
await server.listen()
let browser
try {
  browser = await puppeteer.launch({
    headless: true,
    executablePath: [
      process.env.BROWSER_PATH,
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      '/usr/bin/google-chrome',
    ].find((p) => p && existsSync(p)),
  })
  const page = await browser.newPage()
  await freeMouse(page)
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.error(msg.text())
  })
  if (!webOnly) writeFileSync(folder + 'scene.bin', '')
  await page.exposeFunction('sendFile', (id, base64) => {
    const data = Buffer.from(base64, 'base64')
    if (id === 'scene.bin' && !webOnly) appendFileSync(folder + id, data)
    else if (/^\d+\.png$/.test(id) && !webOnly) writeFileSync(folder + id, data)
    else if (/^[a-z]+-webgl\.png$/.test(id)) writeFileSync(output + id, data)
    else throw Error(id)
  })
  await page.goto(server.resolvedUrls.local[0] + 'camera.html')
  const data = await page.evaluate(
    async (binary) => (await import('/blender/capture.ts')).capture(binary),
    !webOnly,
  )
  if (!webOnly) writeFileSync(folder + 'scene.json', JSON.stringify(data))
  console.log(
    data.cameras.map((c) => c.id).join(', '),
    data.batches.length,
    'batches',
    data.batches.reduce((s, b) => s + b.instances[1] / 16, 0),
    'instances',
    data.bytes,
    'bytes',
  )
} finally {
  await browser?.close()
  await server.close()
}
if (!webOnly && !process.argv.includes('--capture')) {
  runBlender('cycles.py', [], bake ? { PROBES: process.env.PROBES || '192' } : {})
  if (bake) {
    const result = spawnSync(process.execPath, ['blender/reference.mjs', '--web'], { stdio: 'inherit' })
    if (result.error) throw result.error
    process.exitCode = result.status ?? 1
  }
}
