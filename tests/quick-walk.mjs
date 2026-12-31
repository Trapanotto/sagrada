import assert from 'node:assert/strict'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { checkAccessibility } from './axe.mjs'

const server = process.env.PAGE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = process.env.PAGE_URL || server.resolvedUrls.local[0]
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  for (const mobile of [true, false]) {
    const context = await browser.createBrowserContext()
    const page = await context.newPage()
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'deviceMemory', { value: 8 })
      Object.defineProperty(navigator, 'connection', { value: { effectiveType: '4g', downlink: 4 } })
    })
    if (!mobile)
      await page.evaluateOnNewDocument(() => {
        const extension = WebGL2RenderingContext.prototype.getExtension
        WebGL2RenderingContext.prototype.getExtension = function (name) {
          return name === 'WEBGL_multi_draw' ? null : extension.call(this, name)
        }
        window.Worker = class extends Worker {
          constructor(url, options) {
            if (String(url).includes('/mesh.worker-')) throw Error('Worker unavailable')
            super(url, options)
          }
        }
      })
    const requests = [],
      errors = []
    page.on('request', (req) => requests.push(req.url()))
    page.on('pageerror', (err) => errors.push(err.message))
    await page.setViewport(
      mobile
        ? { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }
        : { width: 1366, height: 768 },
    )
    await page.evaluateOnNewDocument(
      (cores) => Object.defineProperty(navigator, 'hardwareConcurrency', { value: cores }),
      mobile ? 12 : 8,
    )
    await page.setCacheEnabled(false)
    await page.emulateNetworkConditions({ download: 500000, upload: 125000, latency: 100 })
    // Delay the large renderer. All four lightweight areas must remain usable.
    let release,
      fail = false
    const renderer = /\/entry-[^/]+\.js$/
    await page.setRequestInterception(true)
    page.on('request', (req) => {
      if (fail && renderer.test(req.url())) void req.abort()
      else if (!release && renderer.test(req.url())) release = () => (fail ? req.abort() : req.continue())
      else void req.continue()
    })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    const room = (name) =>
      page.waitForSelector('#quick-walk[data-room="' + name + '"]', { visible: true, timeout: 30000 })
    await room('plaza')
    const metrics = await page.evaluate(() => {
      const canvas = document.querySelector('body > canvas')
      window.surface = canvas
      window.context = canvas.getContext('webgl2')
      const time = performance.getEntriesByName('walk-ready')[0].startTime
      const bytes = [...performance.getEntriesByType('resource'), ...performance.getEntriesByType('navigation')]
        .filter((e) => e.responseEnd <= time)
        .reduce((sum, e) => sum + e.encodedBodySize, 0)
      return { time: Math.round(time), bytes, pixels: canvas.width * canvas.height }
    })
    console.log(mobile ? 'Phone' : '8 threads', metrics)
    assert.ok(!requests.some((r) => renderer.test(r)), 'The quick frame precedes the full renderer')
    assert.ok(metrics.pixels > 0 && metrics.pixels < 925000)
    assert.ok(metrics.bytes < 95000)
    const parts = () =>
      requests
        .filter((r) => r.includes('/pack/walk-'))
        .map((r) => r.split('/walk-')[1].replace(/-[a-f0-9]{12}\.gzbin$/, ''))
    const required = () => parts().filter((name) => ['plaza', 'facade', 'nave', 'tower', 'crypt'].includes(name))
    await page.waitForFunction(() =>
      performance.getEntriesByType('resource').some((r) => r.name.includes('/walk-facade-')),
    )
    assert.deepEqual(required(), ['plaza', 'facade'])
    if (mobile) await checkAccessibility(page, 'Quick walk')
    if (mobile) {
      const { x, y, width, height } = await (await page.$('#quick-walk .pad button')).boundingBox()
      await page.touchscreen.touchStart(x + width / 2, y + height / 2)
    } else await page.keyboard.down('w')
    await room('nave')
    if (mobile) await page.touchscreen.touchEnd()
    else await page.keyboard.up('w')
    assert.deepEqual(required(), ['plaza', 'facade', 'nave'])
    for (const name of ['tower', 'crypt', 'plaza']) {
      await page.select('#quick-walk select', name)
      await room(name)
    }
    assert.deepEqual(required(), ['plaza', 'facade', 'nave', 'tower', 'crypt'])
    assert.equal(new Set(parts()).size, parts().length)
    assert.ok(release, 'Detail should start automatically while walking')
    assert.equal(requests.filter((r) => renderer.test(r)).length, 1)
    await page.select('#quick-walk select', 'nave')
    await room('nave')
    if (mobile) {
      await page.focus('#quick-walk input')
      await page.keyboard.press('Home')
      await page.evaluate(() => {
        window.sameVisit = true
      })
      await release()
      await page.waitForFunction(() => performance.getEntriesByName('detail-ready').length === 1, {
        timeout: process.env.CI ? 240000 : 120000,
      })
      await page.waitForSelector('#quick-walk', { hidden: true })
      assert.equal(await page.$eval('#hour', (el) => el.valueAsNumber), 7)
      assert.match(page.url(), /#karte\/22\.00\/-60\.00/)
      assert.ok(
        await page.evaluate(
          () =>
            window.sameVisit &&
            window.surface === document.querySelector('body > canvas') &&
            window.context === window.surface.getContext('webgl2') &&
            window.context.getError() === 0 &&
            window.surface.dataset.world === 'lit' &&
            !document.querySelector('main').inert &&
            !document.pointerLockElement &&
            performance.getEntriesByName('detail-ready').length === 1,
        ),
      )
      const camera = await page.evaluate(() => performance.getEntriesByName('detail-ready')[0].detail)
      assert.deepEqual(camera.position, [22, 1.67, -60])
      assert.ok(Math.abs(camera.yaw - Math.PI / 2) < 1e-5 && Math.abs(camera.pitch - 0.24) < 1e-5)
      console.log('Automatic in-page handover OK', page.url())
    } else {
      // Network failures must leave the small renderer operable.
      fail = true
      await release()
      await page.waitForSelector('#quick-walk[data-detail=failed]')
      await page.select('#quick-walk select', 'tower')
      await room('tower')
      if (!process.env.PAGE_URL) {
        await page.evaluate(() => localStorage.setItem('save-data', '1'))
        requests.length = 0
        await page.goto(url, { waitUntil: 'domcontentloaded' })
        await room('plaza')
        // Saving data suppresses optional art, never the controls or primary scene.
        await page.waitForSelector('#quick-walk[data-detail=failed]')
        assert.equal(parts().length, 0, 'Reuse cached square and skip optional detail')
        // Chromium may retry an aborted modulepreload when the import runs.
        // Every attempt must target the same entry as the normal visit.
        const attempts = requests.filter(r => renderer.test(r))
        assert.ok(attempts.length >= 1 && attempts.length <= 2)
        assert.equal(new Set(attempts).size, 1)
      }
    }
    assert.deepEqual(errors, [])
    await context.close()
  }
} finally {
  await browser.close()
  await server?.close()
}
