import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse, loose } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.evaluateOnNewDocument(() => {
    const proto = WebGL2RenderingContext.prototype
    const location = proto.getUniformLocation
    const read = proto.readPixels
    let start
    window.probe = { reads: 0, ms: 0 }
    proto.getUniformLocation = function (program, name) {
      if (name === 'rounds') start = performance.now()
      return location.call(this, program, name)
    }
    proto.readPixels = function (...args) {
      const result = read.apply(this, args)
      if (start !== undefined && args[2] === 1 && args[3] === 1) {
        window.probe.reads++
        window.probe.ms = performance.now() - start
      }
      return result
    }
  })
  const load = async (query = '?schnell=0') => {
    await page.goto(server.resolvedUrls.local[0] + query)
    await page.waitForSelector('aside.ready', { timeout: 90000 })
    return page.evaluate(() => ({
      ...window.probe,
      tier: document.querySelector('#tier').selectedOptions[0].textContent,
    }))
  }
  const first = await load()
  const repeat = await load()
  console.log({ first, repeat })
  assert.ok(first.reads > 0)
  assert.equal(repeat.reads, 0)
  assert.equal(first.tier, repeat.tier)
  const change = (data) => page.evaluate((data) => {
    localStorage.setItem('leistung', JSON.stringify({ ...JSON.parse(localStorage.getItem('leistung')), ...data }))
  }, data)
  await change({ measuredAt: Date.now() - 3600001 })
  assert.ok((await load()).reads > 0, 'Expired measurements must be refreshed')
  await change({ card: 'previous adapter' })
  assert.ok((await load()).reads > 0, 'A different GPU must be measured')
  await change({ speed: null })
  assert.equal((await load('?qualitaet=leicht')).reads, 0, 'Manual quality must bypass measurement')
  assert.ok((await load()).reads > 0, 'An invalid saved speed must not suppress measurement')
  await change({ tooMuch: 'mittel', when: Date.now() })
  const limited = await load()
  assert.equal(limited.reads, 0)
  assert.match(limited.tier, /Leicht/)
  // Changing graphics quality reloads the visit. It must keep the selected place
  // and language, including when the browser does not allow local preferences.
  for (const blocked of [false, true]) {
    if (blocked) await page.evaluateOnNewDocument(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } })
    })
    // A normal link has no language override. Choosing a language must
    // survive a reload without adding a history entry or losing the place.
    await load('?qualitaet=leicht#museum')
    const length = await page.evaluate(() => history.length)
    await page.click('#start-lang [data-lang="ca"]')
    assert.equal(new URL(page.url()).searchParams.get('lang'), blocked ? 'ca' : null)
    await page.reload()
    await page.waitForSelector('aside.ready', { timeout: 90000 })
    assert.equal(await page.$eval('html', (el) => el.lang), 'ca')
    assert.equal(await page.evaluate(() => history.length), length)
    assert.equal(new URL(page.url()).hash, '#museum')
    assert.equal(await page.$eval('#tier', (el) => el.value), 'leicht')
    await load('?lang=en&qualitaet=leicht#museum')
    await begin(page)
    const previousLength = await page.evaluate(() => history.length)
    await page.keyboard.press('m')
    await page.click('#areas button')
    await page.click('#links [data-index="2"]')
    await loose(page)
    assert.equal(new URL(page.url()).hash, '#ort/3')
    await page.keyboard.press('n')
    await page.focus('#guide')
    await page.keyboard.press('Enter')
    await page.focus('#lang')
    await page.keyboard.press('c')
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'ca')
    assert.equal(await page.evaluate(() => document.activeElement.id), 'lang')
    assert.equal(await page.$eval('#instructions', (el) => el.hidden), false)
    await page.select('#lang', 'es')
    assert.equal(await page.evaluate(() => history.length), previousLength)
    await Promise.all([page.waitForNavigation(), page.select('#tier', 'mittel')])
    await page.waitForSelector('aside.ready', { timeout: 90000 })
    const url = new URL(page.url())
    assert.equal(url.hash, '#ort/4')
    assert.equal(url.searchParams.get('qualitaet'), blocked ? 'mittel' : null)
    assert.equal(await page.$eval('#tier', (el) => el.value), 'mittel')
    assert.equal(await page.$eval('h1', (el) => el.textContent), 'Altar mayor')
    assert.equal(await page.$eval('html', (el) => el.lang), 'es')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
