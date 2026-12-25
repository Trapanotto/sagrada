import { freeMouse } from './mouse.mjs'
import { createServer } from 'vite'
import puppeteer from 'puppeteer-core'
import { existsSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const server = await createServer({
  server: { host: '127.0.0.1', open: false, hmr: false },
  plugins: [
    {
      name: 'window-track',
      configureServer(server) {
        server.middlewares.use('/glass.html', (_, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><title>Glas</title>')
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
  await page.goto(server.resolvedUrls.local[0] + 'glass.html')
  const { ranges, pictures, deltas } = await page.evaluate(async () =>
    (await import('/tests/window-camera.ts')).sweepWindows(),
  )
  for (const [id, data] of Object.entries(pictures))
    writeFileSync('view-window-' + id + '.jpg', Buffer.from(data, 'base64'))
  console.log(
    'East and west, 26 views. Maximum per-pane luminance variation',
    Math.max(...ranges).toFixed(2),
    '/ 255',
  )
  console.log(
    'Portal occlusion, maximum mean change and affected pixels',
    Math.max(...deltas.map((d) => d.mean)),
    Math.max(...deltas.map((d) => d.changed)),
  )
  if (process.env.VERBOSE) console.log(deltas.filter((d) => d.changed > 0))
  assert.equal(deltas.length, 13)
  assert.ok(
    deltas.every(({ mean, changed }) => mean < 0.02 && changed < 36),
    JSON.stringify(deltas),
  )
  assert.equal(ranges.length, 16)
  assert.ok(
    ranges.every((d) => d < 32),
    JSON.stringify(ranges),
  )
} finally {
  await browser?.close()
  await server.close()
}
