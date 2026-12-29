import assert from 'node:assert/strict'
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
  await page.evaluateOnNewDocument(() => localStorage.setItem('save-data', '1'))
  await page.goto(server.resolvedUrls.local[0] + '?modell=1', { waitUntil: 'domcontentloaded' })
  const shot = async name => {
    const mini = await page.$('#mini')
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + name + '.png' })
    return Buffer.from(await mini.screenshot())
  }
  await page.waitForSelector('#quick-view.model #mini[data-level="1"]', { visible: true, timeout: 10000 })
  console.log('First model ready', await page.evaluate(() => Math.round(performance.now())), 'ms')
  const coarse = await shot('coarse')
  await checkAccessibility(page, 'Compact model')
  assert.ok(!requests.some(url => url.endsWith('/mini-1.gzbin')))
  await page.click('#save-data')
  await page.waitForSelector('#mini[data-level="2"]', { timeout: 10000 })
  const fine = await shot('fine')
  assert.ok(!coarse.equals(fine))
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
