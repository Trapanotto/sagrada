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
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
