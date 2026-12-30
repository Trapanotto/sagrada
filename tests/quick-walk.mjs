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
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    const room = (name) =>
      page.waitForSelector('#quick-walk[data-room="' + name + '"]', { visible: true, timeout: 30000 })
    await room('plaza')
    const metrics = await page.evaluate(() => {
      const canvas = document.querySelector('#quick-walk canvas')
      const time = performance.getEntriesByName('walk-ready')[0].startTime
      const bytes = [...performance.getEntriesByType('resource'), ...performance.getEntriesByType('navigation')]
        .filter((e) => e.responseEnd <= time)
        .reduce((sum, e) => sum + e.encodedBodySize, 0)
      return { time: Math.round(time), bytes, pixels: canvas.width * canvas.height }
    })
    console.log(mobile ? 'Phone' : '8 threads', metrics)
    assert.ok(metrics.pixels > 0 && metrics.pixels < 925000)
    assert.ok(metrics.bytes < 350000)
    const parts = () =>
      requests.filter((r) => r.includes('/pack/walk-')).map((r) => r.split('/walk-')[1].split('-')[0])
    await page.waitForFunction(() =>
      performance.getEntriesByType('resource').some((r) => r.name.includes('/walk-facade-')),
    )
    assert.deepEqual(parts(), ['plaza', 'facade'])
    if (mobile) await checkAccessibility(page, 'Quick walk')
    if (mobile) {
      const { x, y, width, height } = await (await page.$('#quick-walk .pad button')).boundingBox()
      await page.touchscreen.touchStart(x + width / 2, y + height / 2)
    } else await page.keyboard.down('w')
    await room('nave')
    if (mobile) await page.touchscreen.touchEnd()
    else await page.keyboard.up('w')
    assert.deepEqual(parts(), ['plaza', 'facade', 'nave'])
    for (const name of ['tower', 'crypt', 'plaza']) {
      await page.select('#quick-walk select', name)
      await room(name)
    }
    assert.deepEqual(parts(), ['plaza', 'facade', 'nave', 'tower', 'crypt'])
    assert.ok(!requests.some((r) => /\/(entry-|three-|scene-|shaders-|textures.pack|.*\.sgz)/.test(r)))
    if (!process.env.PAGE_URL) {
      await page.reload({ waitUntil: 'domcontentloaded' })
      await room('plaza')
      assert.equal(parts().filter((name) => name === 'plaza').length, 1)
    }
    await Promise.all([
      page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
      page.click('#quick-walk .detail'),
    ])
    assert.match(page.url(), /qualitaet=leicht.*#karte\//)
    assert.deepEqual(errors, [])
    await context.close()
  }
} finally {
  await browser.close()
  await server?.close()
}
