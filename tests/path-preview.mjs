import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { watchCamera } from './flight.mjs'
import { begin, freeMouse } from './mouse.mjs'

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
  const choose = (index) => page.$$eval('#targets button', (bs, i) => bs[i].click(), index)
  const stats = () => page.$eval('#path-stats', el => el.textContent)
  await page.setViewport({ width: 1024, height: 768 })
  await page.goto(base + '#ort/3')
  await begin(page)
  const before = await camera()
  await key('b')
  await click('#preview-toggle')
  const previews = await page.$$eval('#targets button', buttons => buttons.map(button => {
    const start = performance.now()
    button.click()
    const valid = !document.querySelector('#path-preview').hidden &&
      document.querySelector('#path-goal').textContent === button.textContent &&
      !/NaN|Infinity/.test(document.querySelector('#path-map').innerHTML)
    const elapsed = performance.now() - start
    document.querySelector('#path-back').click()
    return { valid, elapsed }
  }))
  assert.equal(previews.length, 27)
  assert.ok(previews.every(p => p.valid))
  console.log('Slowest of 27 previews (ms)', Math.max(...previews.map(p => p.elapsed)))
  await choose(23)
  assert.equal(await page.$$eval('#path-decks button', buttons => buttons.length), 3)
  assert.match(await stats(), /Treppe/)
  console.log('Metro', await stats())
  for (let i = 1; i <= 3; i++) {
    const selector = '#path-decks button:nth-child(' + i + ')'
    await click(selector)
    assert.equal(await page.$eval(selector, b => b.getAttribute('aria-pressed')), 'true')
    assert.ok(await page.$eval('#path-map > g:last-of-type path', path => path.getTotalLength() > 0))
  }
  await click('#path-back')
  assert.ok(await page.$$eval('#targets button', bs => document.activeElement === bs[23]))
  await choose(0)
  assert.match(await stats(), /Aufzug/)
  console.log('Tower', await stats())
  await click('#path-back')
  await choose(7)
  assert.equal(await stats(), '5 m · ≈ 3 s')
  assert.ok((await camera()).every((v, i) => Math.abs(v - before[i]) < 0.0001))
  assert.equal(await page.evaluate(() => document.activeElement.id), 'path-start')
  await key('Enter')
  await page.waitForFunction(() => window.readEye()[2] < -59.95)
  await page.waitForSelector('#remaining[hidden]')
  assert.equal(await page.$('#minimap .route-line'), null)
  await key('b')
  assert.equal(await page.$eval('#preview-toggle', el => el.checked), false)
  await page.setViewport({ width: 320, height: 640 })
  for (const lang of ['de', 'en', 'es', 'ca']) {
    await page.goto(base + '&lang=' + lang + '#platz')
    await begin(page)
    await key('b')
    await click('#preview-toggle')
    await choose(23)
    const labels = { de: 'Losgehen', en: 'Start walking', es: 'Empezar a caminar', ca: 'Comença a caminar' }
    assert.equal(await page.$eval('#path-start', b => b.textContent), labels[lang] + ' →')
    assert.ok(await page.$eval('dialog', d => d.scrollWidth <= d.clientWidth))
    await click('#path-start')
    await page.waitForSelector('#minimap .route-line')
    await page.waitForSelector('#remaining:not([hidden])')
    const remaining = () => page.$eval('#remaining', el => el.textContent)
    const labelsLeft = { de: 'Noch', en: 'Remaining', es: 'Faltan', ca: 'Queden' }
    assert.ok((await remaining()).startsWith(labelsLeft[lang]))
    await page.waitForFunction(() => parseFloat(document.querySelector('#passage').style.getPropertyValue('--travelled')) > 0)
    const fits = await page.evaluate(() => {
      const box = document.querySelector('#passage').getBoundingClientRect()
      return box.left >= 0 && box.right <= innerWidth && box.bottom < document.querySelector('#minimap').getBoundingClientRect().top
    })
    assert.ok(fits)
    await page.evaluate(() => {
      window.walkLine = document.querySelector('#minimap .route-line')
    })
    const normal = await remaining()
    await page.keyboard.down('Shift')
    await page.waitForFunction(() => document.querySelector('#remaining').textContent.includes('0:'))
    console.log(lang, normal, '→', await remaining())
    assert.ok(await page.evaluate(() => window.walkLine === document.querySelector('#minimap .route-line')))
    await page.keyboard.up('Shift')
    await key('c')
    await page.waitForSelector('#route-summary:not([hidden])')
    assert.ok(await page.$eval('#route-summary span', el => el.textContent.startsWith(
      { de: 'Noch', en: 'Remaining', es: 'Faltan', ca: 'Queden' }[document.documentElement.lang])))
    assert.equal(await page.$$eval('#decks .route-floor[aria-description]', buttons => buttons.length), 3)
    assert.ok(await page.$eval('#map-destinations', el => el.hidden))
    assert.ok(await page.$eval('#plan .past path', path => path.getTotalLength() > 0))
    const paused = await camera()
    for (const floor of ['0', '-10', '-18']) {
      await click('#decks [data-h="' + floor + '"]')
      assert.ok(await page.$eval('#plan .ahead path', path => path.getTotalLength() > 0))
      assert.ok(await page.$eval('dialog', d => d.scrollWidth <= d.clientWidth))
      if (floor === '-18') assert.equal(await page.$eval('#plan .leader', el => getComputedStyle(el).display), 'none')
    }
    await click('#plan')
    assert.ok(await page.$eval('dialog', d => d.open))
    await click('#route-places')
    assert.equal(await page.$eval('#map-destinations', el => el.hidden), false)
    assert.ok((await camera()).every((v, i) => Math.abs(v - paused[i]) < 0.0001))
    await key('c')
    await page.waitForFunction(before => Math.hypot(...window.readEye().map((v, i) => v - before[i])) > .1, {}, paused)
    await key('e')
    await page.waitForSelector('#remaining[hidden]')
    await page.waitForFunction(() => !document.querySelector('#minimap .route-line'))
    await key('c')
    assert.equal(await page.$('#plan .active-route'), null)
    assert.ok(await page.$eval('#route-summary', el => el.hidden))
    assert.ok(await page.$eval('#map-destinations', el => !el.hidden))
    await key('c')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
