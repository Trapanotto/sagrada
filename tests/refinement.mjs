import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
let scans = 0
let outage = false
const server = await preview({
  preview: { port: 0, host: '127.0.0.1' },
  plugins: [{
    name: 'damaged-scan',
    configurePreviewServer(server) {
      server.middlewares.use('/pack/fine', (_req, res, next) => {
        if (++scans === 1 || outage) return res.writeHead(200).end('invalid webp')
        next()
      })
    },
  }],
})
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.evaluateOnNewDocument(() => {
    // Fail the first strip after storage was allocated, keeping the source alive
    // so the test can distinguish explicit cleanup from garbage collection.
    const proto = WebGL2RenderingContext.prototype
    const storage = proto.texStorage2D
    let allocated
    proto.texStorage2D = function (...args) {
      if (args[0] === this.TEXTURE_2D && args[1] > 1) allocated = this.getParameter(this.TEXTURE_BINDING_2D)
      return storage.apply(this, args)
    }
    const decode = window.createImageBitmap
    window.createImageBitmap = async function (source, ...args) {
      if (!window.failedScan && source instanceof ImageBitmap && args.length === 4) {
        window.failedScan = source
        window.failedTexture = allocated
        throw new DOMException('Strip unavailable', 'InvalidStateError')
      }
      return decode(source, ...args)
    }
  })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=hoch')
  await begin(page)
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  // Background shader preparation must still finish when the camera is idle
  // and there are no more scene renders to advance the idle counter.
  await page.waitForSelector('canvas[data-night]', { timeout: 30000 })
  const status = await page.evaluate(() => ({
    closed: window.failedScan?.width === 0,
    released: !!window.failedTexture && !document.querySelector('canvas').getContext('webgl2').isTexture(window.failedTexture),
    ready: document.querySelector('aside').hidden,
    gl: document.querySelector('canvas').getContext('webgl2').getError(),
  }))
  console.log('Full-resolution scans requested', scans, status)
  const all = readdirSync('dist/pack/fine').length
  assert.equal(scans, all - 6)
  await page.evaluate(() => { location.hash = '#ort/3' })
  await page.waitForFunction(expected =>
    performance.getEntriesByType('resource').filter(r => r.name.includes('/pack/fine/')).length === expected,
    { timeout: 30000 }, all)
  assert.equal(scans, all)
  assert.deepEqual(status, { closed: true, released: true, ready: true, gl: 0 })
  outage = true
  scans = 0
  await page.reload()
  await begin(page)
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  assert.equal(scans, 3)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
