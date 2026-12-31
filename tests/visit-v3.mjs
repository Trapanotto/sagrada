import assert from 'node:assert/strict'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const requests = [],
    errors = []
  page.on('request', (r) => requests.push(r.url()))
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 2 })
    const proto = WebGL2RenderingContext.prototype
    const draw = proto.drawElements
    const extension = proto.getExtension
    const tracked = new WeakSet()
    proto.getExtension = function (name) {
      const result = extension.call(this, name)
      if (name === 'WEBGL_multi_draw' && result && !tracked.has(result)) {
        const multi = result.multiDrawElementsWEBGL
        result.multiDrawElementsWEBGL = function (...args) {
          window.draws++
          return multi.apply(this, args)
        }
        tracked.add(result)
      }
      return result
    }
    window.draws = 0
    proto.drawElements = function (...args) {
      window.draws++
      return draw.apply(this, args)
    }
  })
  // Hold the next stage to exercise every route while construction is pending.
  async function holdBuild(tab) {
    await tab.setRequestInterception(true)
    tab.on('request', req => {
      if (!/\/landing-[^/]+\.js$/.test(req.url())) void req.continue()
    })
  }
  await holdBuild(page)
  await page.setCacheEnabled(false)
  await page.emulateNetworkConditions({ download: 500000, upload: 125000, latency: 100 })
  await page.goto(server.resolvedUrls.local[0] + '?lang=de')
  await page.waitForSelector('#quick-walk[data-room=plaza]')
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((e) => e.name.includes('/walk-facade-city-')),
  )
  await new Promise((resolve) => setTimeout(resolve, 800))
  const stats = await page.evaluate(() => {
    const canvas = document.querySelector('body > canvas')
    const time = performance.getEntriesByName('walk-ready')[0].startTime
    return { time, pixels: canvas.width * canvas.height, draws: window.draws }
  })
  console.log(stats)
  // Slow machines may have legitimately reached the 1.2s photo fallback.
  assert.ok(requests.some((url) => url.includes('/landing-')), 'Start automatically on 2 GB')
  assert.ok(stats.draws > 0)
  assert.ok(stats.pixels <= 552000)
  await new Promise((resolve) => setTimeout(resolve, 2100))
  assert.equal(await page.evaluate(() => window.draws), stats.draws)
  assert.ok(!requests.some((url) => /mini-v2|\/entry-|\/three-|\/scene-/.test(url)))
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + name + '.jpg' })
  }
  await shot('plaza')
  await page.select('#quick-walk select', 'nave')
  await page.waitForSelector('#quick-walk[data-room=nave]')
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((e) => e.name.includes('/walk-interior-')),
  )
  await new Promise((resolve) => setTimeout(resolve, 600))
  await shot('nave')
  await page.focus('#quick-walk input')
  await page.keyboard.press('Home')
  await page.waitForFunction(() => document.querySelector('#quick-walk time').textContent === '07:00')
  await shot('morning')
  const base = server.resolvedUrls.local[0]
  await page.goto(base + '?lang=de#ort/1')
  for (let index = 1; index <= 15; index++) {
    const place = 'ort/' + index
    if (index > 1)
      await page.evaluate((hash) => {
        location.hash = hash
      }, place)
    await page.waitForSelector('#quick-walk[data-place="' + place + '"]')
    assert.equal(await page.$eval('body>canvas', (c) => c.getContext('webgl2').getError()), 0)
  }
  await page.evaluate(() => {
    location.hash = 'krypta'
  })
  await page.waitForSelector('#quick-walk[data-place=crypt]')
  assert.ok(!requests.some((url) => /mini-v2|\/entry-|\/three-|\/scene-/.test(url)))
  console.log('15 stations and crypt OK')
  // A narrower, slower phone gets a smaller buffer and no decorative
  // downloads. The controls must fit even with the longest upgrade label.
  const context = await browser.createBrowserContext()
  const phone = await context.newPage()
  const traffic = []
  phone.on('request', request => traffic.push(request.url()))
  phone.on('pageerror', error => errors.push(error.message))
  await phone.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 })
    Object.defineProperty(navigator, 'deviceMemory', { value: 1 })
    Object.defineProperty(navigator, 'connection', { value: { effectiveType: '3g', downlink: 1 } })
  })
  await phone.setViewport({ width: 320, height: 568, isMobile: true, hasTouch: true, deviceScaleFactor: 3 })
  await holdBuild(phone)
  await phone.goto(base + '?lang=es')
  await phone.waitForSelector('#quick-walk[data-room=plaza]')
  for (const [width, height] of [[320, 568], [568, 320]]) {
    await phone.setViewport({ width, height, hasTouch: true, isMobile: true, deviceScaleFactor: 3 })
    const result = await phone.evaluate(async () => {
      const select = selector => document.querySelector('#quick-walk ' + selector)
      select('.detail').textContent = 'Vista completa · 100 %'
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const canvas = document.querySelector('body>canvas')
      const bounds = ['a', 'select', '.detail', 'input', '.pad'].map(s => select(s).getBoundingClientRect())
      return {
        pixels: canvas.width * canvas.height,
        fits: bounds.every((a, i) =>
          a.left >= 0 && a.top >= 0 && a.right <= innerWidth && a.bottom <= innerHeight &&
          bounds.slice(i + 1).every(b =>
            a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)),
      }
    })
    assert.ok(result.pixels > 0 && result.pixels < 322000)
    assert.ok(result.fits, 'Controls overlap at ' + width)
  }
  await new Promise(resolve => setTimeout(resolve, 1700))
  assert.ok(!traffic.some(url => /walk-(ornament|gardens|facade-city)|\/entry-|\/three-/.test(url)))
  assert.ok(traffic.some(url => url.includes('/landing-')), 'Start automatically even over 3G')
  await context.close()
  console.log('Two-core profile, slow connection and narrow layout OK')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
