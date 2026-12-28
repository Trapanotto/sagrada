import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { watchCamera } from './flight.mjs'
import { begin, freeMouse, loose } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.evaluateOnNewDocument(watchCamera)
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const base = server.resolvedUrls.local[0] + '?qualitaet=leicht'
  const key = (k) => page.keyboard.press(k)
  const click = (s) => page.click(s)
  const camera = () => page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
    return [...window.readEye(), ...window.readDirection(), window.readFov()]
  })
  const saved = (i) => '#saved-list > div:nth-child(' + i + ') button:first-child'
  const save = async () => {
    await key('m')
    await click('#save-view')
    await key('Escape')
  }
  const check = async (expected) => {
    const actual = await camera()
    assert.ok(actual.every((v, i) => Math.abs(v - expected[i]) < 0.001), JSON.stringify({ actual, expected }))
  }
  const current = () => page.$eval('#steps [aria-current=true]', (el) => el.title)
  await page.setViewport({ width: 1050, height: 780 })
  await page.goto(base + '#museum')
  await begin(page)
  const museum = await camera()
  await save()
  assert.ok(await page.$eval('#plan-views', (b) => b.hidden))
  await page.evaluate(() => { location.hash = 'rundgang/licht/3' })
  await page.waitForSelector('#observation:not([hidden])')
  await key('+')
  await click('#clock')
  await click('#rain')
  await key('Escape')
  const crossing = await camera()
  await save()
  await page.evaluate(() => { location.hash = 'mosaik' })
  await page.waitForSelector('#observation[hidden]')
  await click('#clock')
  await click('#rain')
  await key('Escape')
  const tower = await camera()
  await save()
  await key('m')
  const reused = await page.evaluate(() => {
    const list = document.querySelector('#saved-list')
    const row = list.firstChild
    for (let i = 0; i < 10; i++) {
      document.querySelector('#close').click()
      document.querySelector('#menu').click()
    }
    return list.childElementCount === 3 && row === list.firstChild
  })
  assert.ok(reused)
  await click('#plan-views')
  await click(saved(3))
  assert.ok(await page.$eval('#play-views', (b) => b.disabled))
  await click(saved(1))
  await click(saved(2))
  await click(saved(1))
  await click(saved(1))
  assert.deepEqual(await page.$$eval('#saved-list [data-order]', (bs) => bs.map((b) => b.dataset.order)), ['3','2','1'])
  await click('#play-views')
  await loose(page)
  await check(museum)
  assert.equal(await current(), 'Museum')
  assert.equal(await page.$eval('#back', (b) => b.disabled), true)
  await key('n')
  await check(crossing)
  assert.equal(await current(), 'Vierung')
  assert.equal(await page.$eval('#rain', (b) => b.ariaPressed), 'true')
  assert.equal(new URL(page.url()).hash, '#rundgang/licht/3')
  await key('-')
  await key('r')
  await check(crossing)
  await page.focus('#steps [aria-current=true]')
  await key('End')
  await check(tower)
  assert.ok(await page.$eval('#steps [aria-current=true]', (b) => b === document.activeElement))
  assert.equal(await page.$eval('#rain', (b) => b.ariaPressed), 'false')
  await key('Home')
  await check(museum)
  await key('p')
  await check(museum)
  await click('#steps button:last-child')
  await check(tower)
  await click('#next')
  assert.ok(await page.$eval('#observation', (el) => el.hidden))
  assert.equal(new URL(page.url()).hash, '#mosaik')
  await page.setViewport({ width: 320, height: 640 })
  for (const [lang, title] of [['de','Eigener Rundgang'],['en','My tour'],['es','Mi ruta'],['ca','La meva ruta']]) {
    await page.select('#lang', lang)
    await key('m')
    await click('#plan-views')
    await click(saved(2))
    await click(saved(3))
    assert.ok(await page.$eval('dialog', (el) => el.scrollWidth <= el.clientWidth))
    await click('#play-views')
    await loose(page)
    assert.equal(await page.$eval('#steps', (el) => el.ariaLabel), title)
    await key('n')
    await check(museum)
    await click('#leave')
    assert.equal(new URL(page.url()).hash, '#museum')
    assert.ok(await page.$eval('#observation', (el) => el.hidden))
  }
  await page.evaluate(() => {
    const sample = JSON.parse(localStorage.getItem('sagrada.views.v1'))[2]
    const views = Array.from({length: 12}, (_, i) => ({...sample, hour: 7 + i, label: 'A'.repeat(46) + i}))
    localStorage.setItem('sagrada.views.v1', JSON.stringify(views))
  })
  await key('m')
  await click('#plan-views')
  const changes = await page.$$eval('#saved-list button', (buttons) => {
    const observer = new MutationObserver(() => {})
    observer.observe(document.querySelector('#saved-list'), { subtree: true, attributes: true })
    buttons.forEach((b) => b.click())
    const writes = observer.takeRecords().length
    observer.disconnect()
    return writes
  })
  assert.ok(changes <= 36, 'Only newly selected buttons should need new numbers')
  await click('#play-views')
  await loose(page)
  assert.equal(await page.$$eval('#steps button', (buttons) => buttons.length), 12)
  await page.focus('#steps button')
  await key('End')
  assert.equal(await page.$eval('#clock time', (el) => el.textContent), '18:00')
  assert.ok(await page.$$eval('#steps button', (buttons) => buttons.every((b) => {
    const r = b.getBoundingClientRect()
    return r.x >= 0 && r.right <= innerWidth && b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  })))
  await key('n')
  assert.ok(await page.$eval('#observation', (el) => el.hidden))
  await page.setViewport({ width: 360, height: 740, hasTouch: true })
  await page.goto(base + '&lang=en#museum')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.tap('#start')
  await page.tap('#menu')
  await page.tap('#plan-views')
  await page.$$eval('#saved-list button', (buttons) => buttons.forEach((b) => b.click()))
  await page.tap('#play-views')
  for (const [width, height] of [[360, 740], [640, 320], [844, 390]]) {
    await page.setViewport({ width, height, hasTouch: true })
    const blocked = await page.$$eval('#steps button, #leave, #next', (buttons) => buttons.filter((b) => {
      const r = b.getBoundingClientRect()
      return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    }).map((b) => b.id || b.title))
    assert.deepEqual(blocked, [], 'Blocked at ' + width + ': ' + JSON.stringify(blocked))
  }
  await page.tap('#steps button:last-child')
  assert.equal(await page.$eval('#clock time', (el) => el.textContent), '18:00')
  await page.tap('#next')
  assert.ok(await page.$eval('#observation', (el) => el.hidden))
  assert.deepEqual(errors, [])
  console.log('Personal tours: custom order, exact cameras, public tour, underground, weather, languages and row reuse OK')
} finally {
  await browser.close()
  await server.close()
}
