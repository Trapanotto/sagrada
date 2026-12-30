import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { checkAccessibility } from './axe.mjs'
import { executablePath } from './browser.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await puppeteer.launch({ executablePath, headless: true })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  const requests = []
  page.on('request', req => requests.push(req.url()))
  let requested = false
  await page.setRequestInterception(true)
  page.on('request', req => {
    // The small scene must work even with the main renderer stalled.
    if (/\/entry-[^/]+\.js$/.test(req.url())) requested = true
    else void req.continue()
  })
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('save-data', '1')
    window.views = []
    window.Worker = class extends Worker {
      constructor(url, options) {
        super(url, options)
        if (options?.name !== 'miniature') return
        this.postMessage = (data, transfer) => {
          if (data.yaw !== undefined) {
            window.views.push(data)
            if (window.views.length === 1) {
              window.releaseView = () => super.postMessage(data)
              return
            }
          }
          super.postMessage(data, transfer)
        }
      }
    }
  })
  // An interior deep link must stay photo-only until the visitor picks the exterior.
  await page.goto(server.resolvedUrls.local[0] + '?modell=1&lang=de#ort/3', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#quick-photo[src$="licht-3.webp"]', { visible: true })
  assert.ok(!requests.some(url => url.includes('/pack/mini-')))
  assert.deepEqual(requests.filter(url => url.includes('/walks/stops/')).map(url => url.split('/').pop()), ['licht-3.webp'])
  await page.select('#first-place', '#ort/8')
  await page.waitForSelector('#quick-view.model #mini[data-level="1"]', { visible: true })
  requests.length = 0
  await page.goto(server.resolvedUrls.local[0] + '?modell=1', { waitUntil: 'domcontentloaded' })
  const shot = async name => {
    const mini = await page.$('#mini')
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + name + '.png' })
    return Buffer.from(await mini.screenshot())
  }
  await page.waitForSelector('#quick-view.model #mini[data-level="1"]', { visible: true, timeout: 10000 })
  console.log('First model ready', await page.evaluate(() => Math.round(performance.now())), 'ms')
  // Keep the visit dictionaries and tour descriptions out of the compact model.
  const scriptBytes = requests.filter(url => /\/assets\/.*\.js$/.test(url))
    .reduce((total, url) => total + statSync('dist' + new URL(url).pathname).size, 0)
  assert.ok(scriptBytes > 0 && scriptBytes < 32000, 'Initial JS bytes: ' + scriptBytes)
  const coarse = await shot('coarse')
  await checkAccessibility(page, 'Compact model')
  assert.equal(requests.filter(url => url.endsWith('/mini-v2-0.gzbin')).length, 1)
  assert.equal(requests.filter(url => url.endsWith('/walks/stops/stadt-2.webp')).length, 1)
  assert.ok(!requests.some(url => url.endsWith('/mini-v2-1.gzbin')))
  await page.click('#save-data')
  await page.waitForSelector('#mini[data-level="2"]', { timeout: 10000 })
  const fine = await shot('fine')
  assert.ok(!coarse.equals(fine))
  // Hold a no-op Home update across twelve frames to simulate a busy worker.
  const waiting = await page.evaluate(async () => {
    const mini = document.querySelector('#mini')
    for (const key of ['Home', ...Array(12).fill('ArrowLeft')]) {
      mini.dispatchEvent(new KeyboardEvent('keydown', { key }))
      await new Promise(resolve => requestAnimationFrame(resolve))
    }
    const count = window.views.length
    window.releaseView()
    return count
  })
  assert.equal(waiting, 1)
  await page.waitForFunction(() => window.views.length === 2)
  assert.ok(Math.abs(await page.evaluate(() => window.views[1].yaw) - (0.88 + 12 * 0.18)) < 1e-9)
  await page.focus('#mini')
  await page.keyboard.press('Home')
  await page.waitForFunction(() => window.views.length === 3)
  const box = await (await page.$('#mini')).boundingBox()
  const x = box.x + box.width/2, y = box.y + box.height/2
  await page.touchscreen.touchStart(x, y)
  await page.touchscreen.touchMove(x+88, y+22)
  await page.touchscreen.touchEnd()
  const rotated = await shot('rotated')
  assert.ok(!fine.equals(rotated))
  await page.tap('[data-magnify="1.25"]')
  const zoomed = await shot('zoom')
  assert.ok(!rotated.equals(zoomed))
  await page.focus('#mini')
  await page.keyboard.press('ArrowUp')
  assert.ok(!zoomed.equals(await shot('keyboard')))
  await page.tap('#quick-next')
  await page.waitForSelector('#quick-view:not(.model) #quick-photo[src$="licht-1.webp"]', { visible: true })
  await page.tap('#quick-prev')
  await page.waitForSelector('#quick-view.model')
  await page.click('#start-lang [lang=ca]')
  assert.equal(await page.$eval('#mini', el => el.ariaLabel), 'Model 3D de la basílica')
  assert.equal(requested, false)
  assert.ok(!requests.some(url => /three-|scene-|shaders-|textures.pack/.test(url)))
  const texture = page.waitForRequest(r => r.url().endsWith('/textures.pack'))
  await page.click('#load-visit')
  await page.waitForSelector('aside:not(.compact) #progress', { visible: true })
  await texture
  assert.equal(requested, true)
  assert.deepEqual(errors, [])
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
