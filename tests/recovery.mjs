import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
let failure = 'portraits'
const server = await preview({
  preview: { port: 0, host: '127.0.0.1' },
  plugins: [{
    name: 'missing-assets',
    configurePreviewServer(server) {
      server.middlewares.use('/pack/portraits.sgz', (_req, res, next) => {
        if (failure === 'portraits') return res.writeHead(503).end()
        if (failure === 'corrupt') {
          // Valid pack with no filtered sections but an incomplete head study.
          const invalid = Buffer.concat([Buffer.from([2, 0, 0, 0]), Buffer.from('[]'), Buffer.alloc(8)])
          return res.writeHead(200).end(gzipSync(invalid))
        }
        // Let the portal fail while the sculpture workers still wait for portraits.
        if (failure === 'portal' || failure === 'pending') return
        next()
      })
      server.middlewares.use('/pack/portal-preview.sgz', (_req, res, next) => {
        if (failure === 'portal') return res.writeHead(503).end()
        next()
      })
    },
  }],
})
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.setViewport({ width: 390, height: 760 })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const base = server.resolvedUrls.local[0]
  await page.evaluateOnNewDocument(() => {
    window.loadingWorkers = new Set()
    window.Worker = class extends Worker {
      constructor(url, opts) {
        super(url, opts)
        if (/depot|workshop/.test(opts?.name ?? url)) window.loadingWorkers.add(this)
      }
      terminate() {
        window.loadingWorkers.delete(this)
        super.terminate()
      }
    }
  })
  // Simulate an unavailable graphics context without changing browser settings.
  const block = await page.evaluateOnNewDocument(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args)
    }
  })
  for (const [lang, label] of [['en', 'Try again'], ['es', 'Reintentar'], ['ca', 'Torna-ho a provar'], ['de', 'Erneut versuchen']]) {
    await page.goto(base + '?qualitaet=leicht&lang=' + lang + '#museum')
    await page.waitForSelector('aside > button:not([hidden])', { visible: true })
    assert.equal(await page.$eval('aside > button:not([hidden])', (b) => b.textContent), label)
    assert.ok(await page.$eval('#progress', (bar) => bar.hidden))
    assert.ok(await page.$eval('#retry', (b) => document.activeElement === b))
    assert.equal(await page.$eval('#start', (b) => b.hidden), true)
  }
  await page.removeScriptToEvaluateOnNewDocument(block.identifier)
  await Promise.all([page.waitForNavigation(), page.keyboard.press('Enter')])
  await page.waitForSelector('#retry', { visible: true })
  assert.equal(await page.$eval('aside [role="status"]', (e) => e.textContent), 'Laden fehlgeschlagen. WebGL 2 und Verbindung prüfen.')
  failure = 'portal'
  await Promise.all([page.waitForNavigation(), page.click('#retry')])
  await page.waitForSelector('#retry', { visible: true })
  await page.waitForFunction(() => window.loadingWorkers.size === 0)
  failure = 'corrupt'
  await Promise.all([page.waitForNavigation(), page.click('#retry')])
  await page.waitForSelector('#retry', { visible: true })
  await page.waitForFunction(() => window.loadingWorkers.size === 0, { timeout: 3500 })
  // Context loss must also stop workers blocked on unfinished downloads.
  failure = 'pending'
  await Promise.all([page.waitForNavigation(), page.click('#retry')])
  await page.waitForFunction(() => window.loadingWorkers.size > 1)
  await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    gl.getExtension('WEBGL_lose_context').loseContext()
  })
  await page.waitForSelector('#retry', { visible: true })
  await page.waitForFunction(() => window.loadingWorkers.size === 0, { timeout: 3500 })
  failure = null
  // Lose the context while parallel shader compilation is still pending.
  const stalled = await page.evaluateOnNewDocument(() => {
    const proto = WebGL2RenderingContext.prototype
    const getExtension = proto.getExtension
    const parameter = proto.getProgramParameter
    window.shaderPolls = 0
    proto.getExtension = function (name) {
      if (name === 'KHR_parallel_shader_compile') return { COMPLETION_STATUS_KHR: 0x91b1 }
      return getExtension.call(this, name)
    }
    proto.getProgramParameter = function (id, key) {
      if (key !== 0x91b1) return parameter.call(this, id, key)
      if (++window.shaderPolls === 1) this.getExtension('WEBGL_lose_context').loseContext()
      return false
    }
  })
  await Promise.all([page.waitForNavigation(), page.click('#retry')])
  await page.waitForFunction(() => window.shaderPolls > 0, { timeout: 90000 })
  await page.waitForSelector('#retry', { visible: true })
  await page.waitForFunction(() => window.loadingWorkers.size === 0, { timeout: 3500 })
  // Worker shutdown no longer waits for shader polling. Allow several polling intervals.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 120)))
  assert.equal(await page.evaluate(() => window.shaderPolls), 1)
  await page.removeScriptToEvaluateOnNewDocument(stalled.identifier)
  // Refuse the second workshop worker after the first has already started.
  const limited = await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
    window.workshopAttempts = 0
    window.Worker = class extends Worker {
      constructor(url, opts) {
        if (/workshop/.test(opts?.name ?? url) && ++window.workshopAttempts >= 2) throw new Error('Worker limit')
        super(url, opts)
      }
    }
  })
  await Promise.all([page.waitForNavigation(), page.click('#retry')])
  await begin(page)
  // Production workers retry via a data URL when the blob URL is refused.
  assert.equal(await page.evaluate(() => window.workshopAttempts), 3)
  assert.equal(await page.$eval('#progress', (bar) => bar.ariaValueNow), '100')
  assert.equal(await page.$eval('#percent', (el) => el.textContent), '100 %')
  await page.waitForFunction(() => window.loadingWorkers.size === 0)
  await page.removeScriptToEvaluateOnNewDocument(limited.identifier)
  assert.equal(new URL(page.url()).hash, '#museum')
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = async () => { throw new DOMException('Denied', 'NotAllowedError') }
    document.querySelector('#full').click()
  })
  await page.waitForSelector('#landing-hint:not([hidden])')
  assert.match(await page.$eval('#landing-hint', (el) => el.textContent), /Vollbildmodus/)
  assert.equal(await page.$eval('#full', (el) => el.ariaPressed), 'false')
  // A slow GPU fence or stalled JPEG encoder must not trap the visitor.
  const width = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2')
    gl.clientWaitSync = (fence) => {
      window.heldFence = fence
      return gl.TIMEOUT_EXPIRED
    }
    HTMLAnchorElement.prototype.click = () => { window.downloaded = true }
    document.querySelector('#photo').click()
    return canvas.width
  })
  await page.waitForFunction(() => !!window.heldFence)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#capture:not([open])', { timeout: 5000 })
  const released = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2')
    delete gl.clientWaitSync
    canvas.toBlob = (done) => { window.finishEncoding = done }
    document.querySelector('#photo').click()
    return !gl.isSync(window.heldFence)
  })
  assert.ok(released)
  await page.waitForFunction(() => !!window.finishEncoding, { timeout: 60000 })
  await page.click('#capture button')
  await page.waitForSelector('#capture:not([open])', { timeout: 5000 })
  await page.evaluate(() => window.finishEncoding(new Blob(['late'])))
  assert.equal(await page.evaluate(() => !!window.downloaded), false)
  assert.equal(await page.$eval('canvas', (c) => c.width), width)
  assert.ok(await page.$eval('#landing-hint', (el) => el.hidden))
  await page.evaluate(() => {
    document.querySelector('canvas').toBlob = (done) => done(null)
    document.querySelector('#photo').click()
  })
  await page.waitForSelector('#landing-hint:not([hidden])', { timeout: 60000 })
  assert.equal(await page.$eval('#landing-hint', (el) => el.textContent), 'Das Foto ist nicht gelungen.')
  await page.keyboard.press('m')
  await page.waitForSelector('dialog[open]')
  await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    window.loss = gl.getExtension('WEBGL_lose_context')
    window.loss.loseContext()
  })
  await page.waitForSelector('aside #retry', { visible: true })
  assert.equal(await page.$('dialog[open]'), null)
  assert.equal(await page.$eval('aside [role="status"]', (e) => e.textContent), 'Grafik wird wiederhergestellt…')
  await Promise.all([page.waitForNavigation(), page.evaluate(() => window.loss.restoreContext())])
  await page.waitForSelector('aside.ready', { timeout: 90000 })
  assert.equal(new URL(page.url()).hash, '#museum')
  assert.deepEqual(errors, [])
  console.log('Four localized failures, HTTP 503, corrupt portraits, worker fallback, stalled capture cancellation, keyboard retry, GPU loss during downloads, compilation and dialog, restoration OK')
} finally {
  server.httpServer.close()
  await browser.close()
}
