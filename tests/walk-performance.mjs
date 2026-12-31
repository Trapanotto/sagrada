import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { freeMouse, begin } from './mouse.mjs'

// Record only animation callbacks which actually draw to the canvas.
// No per-frame readPixels, screenshots or artificial animation clock.
function record() {
  const glp = WebGL2RenderingContext.prototype
  const original = window.requestAnimationFrame.bind(window)
  const viewport = glp.viewport,
    locationOf = glp.getUniformLocation,
    vector = glp.uniform3f
  const eyes = new WeakSet()
  let current,
    device,
    timer,
    active = false,
    frameNumber = 0,
    eye = 66
  const rows = [],
    queries = []
  glp.getUniformLocation = function (p, name) {
    const loc = locationOf.call(this, p, name)
    if (loc && name === 'eye') eyes.add(loc)
    return loc
  }
  glp.uniform3f = function (loc, x, y, z) {
    if (active && eyes.has(loc) && Math.abs(z + 60) < 0.1 && Math.abs(y - 1.67) < 0.5) eye = x
    return vector.call(this, loc, x, y, z)
  }
  glp.viewport = function (x, y, w, h) {
    if (current && this === device && x === 0 && y === 0) {
      if (!current.started) {
        current.started = true
        if (timer && frameNumber % 10 === 0) {
          current.query = device.createQuery()
          device.beginQuery(timer.TIME_ELAPSED_EXT, current.query)
        }
      }
      current.last = [w, h]
    }
    return viewport.call(this, x, y, w, h)
  }
  const bind = glp.bindFramebuffer
  let screen = false
  glp.bindFramebuffer = function (target, obj) {
    if (active && this === device && target !== this.READ_FRAMEBUFFER) screen = !obj
    return bind.call(this, target, obj)
  }
  window.requestAnimationFrame = (cb) =>
    original((t) => {
      if (!active) return cb(t)
      const row = (current = { time: performance.now(), raf: t })
      try {
        return cb(t)
      } finally {
        current = null
        if (row.query) device.endQuery(timer.TIME_ELAPSED_EXT)
        if (row.started && screen) {
          const rec = { time: row.time, raf: t, cpu: performance.now() - row.time, x: eye, width: row.last[0] }
          rows.push(rec)
          frameNumber++
          if (row.query) queries.push([rec, row.query])
        } else if (row.query) device.deleteQuery(row.query)
      }
    })
  window.startMeasure = () => {
    device = document.querySelector('body>canvas').getContext('webgl2')
    const ext = device.getExtension('WEBGL_debug_renderer_info')
    timer = device.getExtension('EXT_disjoint_timer_query_webgl2')
    if (timer) device.getParameter(timer.GPU_DISJOINT_EXT)
    active = true
    return {
      renderer: ext ? device.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
      timer: !!timer,
      canvas: [device.canvas.width, device.canvas.height],
    }
  }
  window.stopMeasure = async () => {
    active = false
    for (
      let i = 0;
      i < 90 && queries.length && !device.getQueryParameter(queries.at(-1)[1], device.QUERY_RESULT_AVAILABLE);
      i++
    )
      await new Promise(original)
    const invalid = timer && device.getParameter(timer.GPU_DISJOINT_EXT)
    for (const [rec, q] of queries) {
      if (!invalid && device.getQueryParameter(q, device.QUERY_RESULT_AVAILABLE))
        rec.gpu = device.getQueryParameter(q, device.QUERY_RESULT) / 1e6
      device.deleteQuery(q)
    }
    if (device.getError() || device.isContextLost()) throw Error('WebGL')
    return rows
  }
  window.walkX = () => eye
}
function summarize(rows) {
  const intervals = rows.slice(1).map((r, i) => r.time - rows[i].time)
  const elapsed = rows.at(-1).time - rows[0].time
  const stats = (list, p) =>
    list.length ? +list.sort((a, b) => a - b)[Math.ceil(list.length * p) - 1].toFixed(2) : null
  const gpu = rows.map((r) => r.gpu).filter((x) => x > 0)
  return {
    frames: intervals.length,
    seconds: +(elapsed / 1000).toFixed(2),
    fps: +((1000 * intervals.length) / elapsed).toFixed(2),
    p50: stats(intervals, 0.5),
    p95: stats(intervals, 0.95),
    p99: stats(intervals, 0.99),
    over50: intervals.filter((t) => t > 50).length,
    cpu50: stats(
      rows.map((r) => r.cpu),
      0.5,
    ),
    gpu50: stats(gpu, 0.5),
    gpu95: stats(gpu, 0.95),
    gpuSamples: gpu.length,
  }
}
const prefix = process.env.LOG_PREFIX || '.local/walk-'
mkdirSync(dirname(prefix), { recursive: true })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 240000 })
try {
  for (const tier of (process.env.TIERS || 'base leicht ultra').split(' ')) {
    const page = await browser.newPage()
    const mobile = tier === 'base' || tier === 'leicht'
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await freeMouse(page)
    await page.evaluateOnNewDocument(record)
    await page.setViewport(
      mobile
        ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
        : { width: 1920, height: 1080 },
    )
    if (mobile) {
      await page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
        Object.defineProperty(navigator, 'deviceMemory', { value: 2 })
      })
      await page.emulateCPUThrottling(4)
    }
    const quick = tier === 'base'
    await page.goto(server.resolvedUrls.local[0] + '?lang=de' + (quick ? '&messung=1' : '&qualitaet=' + tier + '#ort/8'))
    if (quick) await page.waitForSelector('#quick-walk[data-room=plaza]')
    else {
      if (mobile) {
        await page.waitForSelector('aside.ready #start', { visible: true, timeout: 180000 })
        await page.click('#start')
        await page.waitForSelector('aside[hidden]')
      } else await begin(page, 180000)
      await page.waitForSelector('html[data-complete]', { timeout: 180000 })
    }
    await new Promise((r) => setTimeout(r, 1800))
    const info = await page.evaluate(() => window.startMeasure())
    console.log(tier, info)
    if (quick) {
      await page.keyboard.down('w')
      await page.waitForFunction(() => window.walkX() <= 0.25, { timeout: 90000 })
      await page.keyboard.up('w')
    } else {
      await page.evaluate(() => document.querySelector('#enter').click())
      await page.waitForSelector('#arrival[hidden]', { timeout: 150000 })
      assert.equal(await page.$eval('h1', (h) => h.textContent), 'Vierung')
    }
    const rows = await page.evaluate(() => window.stopMeasure())
    assert.deepEqual(errors, [])
    assert.ok(
      rows.length > 80 && rows[0].x > 60 && rows.at(-1).x < 1,
      JSON.stringify([rows.length, rows[0], rows.at(-1)]),
    )
    const summary = {
      all: summarize(rows),
      outside: summarize(rows.filter((r) => r.x > 32)),
      inside: summarize(rows.filter((r) => r.x <= 32)),
    }
    console.log(tier, JSON.stringify(summary))
    writeFileSync(prefix + tier + '.json', JSON.stringify({ tier, info, summary, rows }))
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
