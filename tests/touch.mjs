import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { watchCamera } from './flight.mjs'
import { freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await freeMouse(page)
  await page.evaluateOnNewDocument(watchCamera)
  await page.setViewport({ width: 390, height: 844, hasTouch: true })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.goto(server.resolvedUrls.local[0] + '?lang=en&qualitaet=leicht')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  assert.equal(await page.$eval('#minimap', el => el.title), 'Open map (C) · Hide mini-map (V)')
  await page.click('#start')
  const height = () => page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
    return window.readEye()[1]
  })
  // Read the actual projection on the GPU after a phone rotation and reset.
  await page.waitForFunction(() => Math.abs(window.readFov() - 84) < 0.1)
  await page.setViewport({ width: 844, height: 390, hasTouch: true })
  const landscape = 360 / Math.PI * Math.atan(Math.tan(46 * Math.PI / 180) * 390 / 844)
  await page.waitForFunction((fov) => Math.abs(window.readFov() - fov) < 0.1, {}, landscape)
  await page.keyboard.press('r')
  await height()
  assert.ok(Math.abs(await page.evaluate(() => window.readFov()) - landscape) < 0.1)
  await page.mouse.move(410, 180)
  await page.mouse.wheel({ deltaY: -300 })
  await page.waitForFunction(() => window.readFov() < 40)
  const zoom = await page.evaluate(() => window.readFov())
  await page.setViewport({ width: 390, height: 844, hasTouch: true })
  await page.waitForFunction(() => document.querySelector('canvas').width === 390)
  assert.ok(Math.abs(await page.evaluate(() => window.readFov()) - zoom) < 0.1)
  await page.keyboard.press('r')
  await page.waitForFunction(() => Math.abs(window.readFov() - 84) < 0.1)
  // A parallel two-finger move must preserve zoom even if the first
  // pointer briefly pushes the view past its widest angle.
  const direction = await page.evaluate(() => window.readDirection())
  const left = await page.touchscreen.touchStart(110, 350)
  const right = await page.touchscreen.touchStart(250, 350)
  await left.move(150, 350)
  await right.move(290, 350)
  await height()
  assert.ok(Math.abs(await page.evaluate(() => window.readFov()) - 84) < 0.1)
  await left.move(290, 350)
  await right.move(340, 350)
  await left.move(60, 350)
  await page.waitForFunction(() => Math.abs(window.readFov() - 42) < 0.1)
  assert.deepEqual(await page.evaluate(() => window.readDirection()), direction)
  await right.end()
  await left.move(140, 350)
  await left.end()
  await height()
  assert.notDeepEqual(await page.evaluate(() => window.readDirection()), direction)
  await page.keyboard.press('r')
  await page.waitForFunction(() => Math.abs(window.readFov() - 84) < 0.1)
  // Keyboard zoom is reversible. Modified shortcuts belong to the browser.
  await page.keyboard.press('+')
  await page.waitForFunction(() => Math.abs(window.readFov() - 70) < 0.1)
  await page.keyboard.press('-')
  await page.waitForFunction(() => Math.abs(window.readFov() - 84) < 0.1)
  for (const modifier of ['ctrlKey', 'metaKey']) {
    assert.ok(await page.evaluate((key) => document.dispatchEvent(
      new KeyboardEvent('keydown', { key: '+', [key]: true, bubbles: true, cancelable: true }),
    ), modifier))
  }
  for (const [deltaMode, deltaY] of [[0, -96], [1, -3], [2, -1]]) {
    await page.$eval('canvas', (canvas, deltaMode, deltaY) => {
      canvas.dispatchEvent(new WheelEvent('wheel', { deltaMode, deltaY, cancelable: true }))
    }, deltaMode, deltaY)
    const expected = 84 * Math.exp(deltaMode === 2 ? -0.3 : -0.096)
    await page.waitForFunction((fov) => Math.abs(window.readFov() - fov) < 0.1, {}, expected)
    await page.keyboard.press('r')
    await page.waitForFunction(() => Math.abs(window.readFov() - 84) < 0.1)
  }
  const up = '#climb button:first-child'
  const down = '#climb button:last-child'
  // The first tap on a faded control should only reveal it. Touch browsers
  // may retarget the synthetic click after pointerdown changes the layout.
  await page.waitForSelector('main.quiet', { timeout: 12000 })
  const mode = await page.$eval('#mode', (el) => {
    const r = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, opacity: style.opacity, duration: style.transitionDuration }
  })
  assert.equal(mode.duration, '0s')
  assert.equal(mode.opacity, '0')
  await page.touchscreen.tap(mode.x, mode.y)
  await page.waitForSelector('main:not(.quiet)')
  assert.equal(await page.$eval('#mode', (el) => el.ariaPressed), 'false')
  // Shift changes speed but must not restart rendering in a still scene.
  await page.waitForSelector('html[data-complete]', { timeout: 60000 })
  await page.keyboard.down('Shift')
  const calls = await page.evaluate(async () => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const draw = gl.drawArrays
    let count = 0
    gl.drawArrays = function (...args) {
      count++
      return draw.apply(this, args)
    }
    for (let i = 0; i < 12; i++) await new Promise(requestAnimationFrame)
    delete gl.drawArrays
    return count
  })
  await page.keyboard.up('Shift')
  assert.equal(calls, 0)
  await page.touchscreen.tap(mode.x, mode.y)
  await page.waitForSelector(up, { visible: true })
  const ground = await height()
  await page.focus(up)
  await page.keyboard.press('Enter')
  const high = await height()
  console.log({ ground, high, label: await page.$eval(up, (el) => el.ariaLabel) })
  assert.ok(Math.abs(high - ground - 1) < 0.001)
  await page.focus(down)
  await page.keyboard.press('Space')
  assert.ok(Math.abs(await height() - ground) < 0.001)
  const center = await page.$eval(up, (el) => {
    const r = el.getBoundingClientRect()
    return [r.x + r.width / 2, r.y + r.height / 2]
  })
  const finger = await page.touchscreen.touchStart(...center)
  assert.ok(await height() > ground)
  await finger.end()
  const released = await height()
  assert.equal(await height(), released)
  await page.keyboard.press('f')
  await page.waitForSelector('#jump', { visible: true })
  await page.waitForFunction(y => Math.abs(readEye()[1] - y) < .001 && !document.querySelector('#open-sights').disabled,
    { timeout: 4000 }, ground)
  await page.tap('#open-sights')
  await page.waitForSelector('#sights:not([hidden])', { timeout: 3000 })
  await page.tap('#sight-zoom')
  const subject = () => page.$eval('#sight-name', el => el.textContent)
  const firstSubject = await subject()
  const swipe = async (x, y) => {
    const point = await page.touchscreen.touchStart(180, 350)
    await point.move(x, y)
    await point.end()
  }
  await swipe(160, 350)
  await swipe(110, 480)
  assert.equal(await subject(), firstSubject)
  await swipe(60, 360)
  assert.notEqual(await subject(), firstSubject)
  await swipe(300, 350)
  assert.equal(await subject(), firstSubject)
  const checkScale = async scale => {
    await page.waitForFunction(n => {
      const ratio = Math.tan(84 * Math.PI / 360) / Math.tan(readFov() * Math.PI / 360)
      return Math.abs(ratio - n) < .001 && document.querySelector('[data-scale][aria-pressed=true]').dataset.scale === String(n)
    }, {timeout: 4000}, scale)
  }
  await checkScale(2)
  const a = await page.touchscreen.touchStart(125, 360)
  const b = await page.touchscreen.touchStart(225, 360)
  await b.move(310, 360)
  await checkScale(4)
  await b.end()
  await a.move(300, 360)
  await a.end()
  assert.equal(await subject(), firstSubject)
  const c = await page.touchscreen.touchStart(80, 360)
  const d = await page.touchscreen.touchStart(300, 360)
  await c.move(200, 360)
  await checkScale(2)
  await c.end()
  await d.end()
  assert.equal(await subject(), firstSubject)
  await page.keyboard.press('+')
  await checkScale(4)
  await page.keyboard.press('-')
  await checkScale(2)
  await page.mouse.move(200, 360)
  await page.mouse.down()
  await page.mouse.move(80, 360)
  await page.mouse.up()
  assert.notEqual(await subject(), firstSubject)
  await page.keyboard.press('ArrowLeft')
  assert.equal(await subject(), firstSubject)
  console.log('Binocular swipe, drag, two-finger zoom, keyboard and release OK')
  await page.tap('#sight-back')
  await page.tap('#sight-back')
  await page.waitForSelector('dialog:not([open]) #sights', { timeout: 3000 })
  await page.focus('#guide')
  await page.keyboard.press('Enter')
  for (const [lang, labels] of [
    ['de', ['Hüpfen', 'Steigen', 'Sinken', 'Flugmodus', 'Schließen']],
    ['es', ['Saltar', 'Subir', 'Bajar', 'Modo de vuelo', 'Cerrar']],
    ['ca', ['Salta', 'Puja', 'Baixa', 'Mode de vol', 'Tanca']],
    ['en', ['Jump', 'Ascend', 'Descend', 'Flight mode', 'Close']],
  ]) {
    await page.select('#lang', lang)
    const first = { de: 'Umsehen', en: 'Look around', es: 'Mirar alrededor', ca: 'Mira al voltant' }
    assert.equal(await page.$eval('#instructions dt', (el) => el.textContent), first[lang])
    assert.equal(await page.$$eval('#instructions dd', (entries) => entries.length), 10)
    assert.ok(await page.$eval('dialog[open]', (d) => d.scrollWidth <= d.clientWidth))
    const actual = await page.evaluate((selectors) =>
      selectors.map((s) => document.querySelector(s).ariaLabel), ['#jump', up, down, '#mode', '#close'])
    assert.deepEqual(actual, labels)
    const map = { de: 'Karte öffnen', en: 'Open map', es: 'Abrir mapa', ca: 'Obre el mapa' }
    assert.ok((await page.$eval('#minimap', el => el.title)).startsWith(map[lang]))
    assert.ok(await page.$eval('dialog[open]', (d) => d.getAttribute('aria-labelledby') === d.querySelector('#instructions h2').id))
  }
  await page.keyboard.press('Escape')
  await page.keyboard.press('r')
  await page.tap('#reliefs')
  for (const [width, height] of [[320, 640], [360, 780], [490, 320], [700, 400], [900, 720]]) {
    await page.setViewport({ width, height, hasTouch: true })
    for (const [lang, distance] of [['de', 'Abstand'], ['es', 'Distancia'], ['ca', 'Distància'], ['en', 'Distance']]) {
      await page.select('#lang', lang)
      const blocked = await page.$$eval('#sculpture button', (buttons) => buttons.filter((b) => {
        const r = b.getBoundingClientRect()
        return !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }).map((b) => b.id))
      assert.deepEqual(blocked, [], lang + ' at ' + width)
      assert.equal(await page.$eval('#closeup', (b) => b.parentElement.ariaLabel), distance)
    }
  }
  await page.setViewport({ width: 320, height: 640, hasTouch: true })
  await page.tap('#closeup')
  assert.equal(await page.$eval('#closeup', (el) => el.ariaPressed), 'true')
  assert.equal(await page.$eval('#birth', (el) => el.title), 'Portal of Charity · Nativity of Jesus')
  // The walking pad and the minimap must leave all five tour stops reachable.
  await page.keyboard.press('g')
  await page.click('#choices button')
  for (const [width, height] of [[320, 640], [390, 844], [568, 320], [640, 320], [844, 390], [1024, 768]]) {
    await page.setViewport({ width, height, hasTouch: true })
    for (const lang of ['ca', 'es', 'en', 'de']) {
      await page.select('#lang', lang)
      const blocked = await page.$$eval('#steps button, #auto-tour, #narrate:not([hidden])', (buttons) => buttons.filter((button) => {
        const r = button.getBoundingClientRect()
        return !button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
      }).map((button) => button.title))
      assert.deepEqual(blocked, [], lang + ' tour at ' + width)
    }
    await page.tap('#steps button:nth-child(3)')
    assert.equal(await page.$eval('h1', (h) => h.textContent), 'Vierung')
    await page.tap('#steps button:first-child')
    assert.equal(await page.$eval('h1', (h) => h.textContent), 'Säulenwald')
  }
  // A shared stop restores its observation, time and navigation on reload.
  await page.tap('#steps button:nth-child(3)')
  const note = await page.$eval('#observation p', (p) => p.textContent)
  assert.equal(new URL(page.url()).hash, '#rundgang/licht/3')
  await page.reload()
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.click('#start')
  assert.equal(await page.$eval('#observation p', (p) => p.textContent), note)
  assert.equal(await page.$eval('time', (el) => el.textContent), '12:00')
  assert.equal(await page.$eval('#steps [aria-current=true]', (b) => b.title), 'Vierung')
  await page.keyboard.press('n')
  assert.equal(new URL(page.url()).hash, '#rundgang/licht/4')
  await page.evaluate(() => { location.hash = '#rundgang/stadt/2/hoffnungsportal/detail' })
  await page.waitForSelector('#hope[aria-pressed=true]')
  assert.equal(await page.$eval('#closeup', (b) => b.ariaPressed), 'true')
  assert.equal(await page.$eval('time', (el) => el.textContent), '09:00')
  await height()
  await page.tap('#faith')
  await page.waitForSelector('#faith[aria-pressed=true]', { timeout: 4000 })
  assert.equal(new URL(page.url()).hash, '#rundgang/stadt/2/glaubensportal/detail')
  await page.click('#leave')
  assert.equal(new URL(page.url()).hash, '#glaubensportal/detail')
  await page.setViewport({ width: 320, height: 640, hasTouch: true })
  await page.tap('#walks')
  await page.waitForSelector('#choices article:nth-child(4) button:first-child', { visible: true })
  await page.tap('#choices article:nth-child(4) button:first-child')
  await page.waitForSelector('#observation:not([hidden])')
  assert.equal(new URL(page.url()).hash, '#rundgang/krypta/1')
  const titles = await page.evaluate(() => {
    const observer = new MutationObserver(() => {})
    observer.observe(document.querySelector('h1'), { childList: true })
    for (let i = 0; i < 4; i++) document.querySelector('#next').click()
    const labels = observer.takeRecords().map((r) => r.addedNodes[0].textContent)
    observer.disconnect()
    return labels
  })
  assert.deepEqual(titles, ['Gaudís Grab', 'Museum', 'Hängemodell', 'Modellwerkstatt'])
  await page.tap('#steps button:nth-child(4)')
  await page.waitForSelector('#steps button:nth-child(4)[aria-current=true]', { timeout: 3000 })
  assert.equal(new URL(page.url()).hash, '#rundgang/krypta/4')
  await page.reload()
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.tap('#start')
  assert.ok(Math.abs((await height()) + 8.33) < 0.01)
  for (const [lang, label] of [['de', 'Hängemodell'], ['en', 'Funicular Model'], ['es', 'Maqueta funicular'], ['ca', 'Maqueta funicular']]) {
    await page.select('#lang', lang)
    assert.equal(await page.$eval('#steps [aria-current=true]', (b) => b.title), label)
    assert.equal(await page.$eval('h1', (el) => el.textContent), label)
    assert.match(await page.$eval('#number', (el) => el.textContent), /4 .* 5/)
  }
  await page.tap('#leave')
  await page.waitForSelector('#observation[hidden]')
  assert.equal(new URL(page.url()).hash, '#modell')
  assert.match(await page.$eval('#number', (el) => el.textContent), /-10 m/)
  await page.tap('#walks')
  await page.tap('#choices article:nth-child(5) button:first-child')
  await page.waitForSelector('#observation:not([hidden])')
  assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/1')
  assert.ok(Math.abs(await height() - 15.021) < 0.01)
  assert.ok(await page.$('#minimap .church'))
  assert.equal(await page.$('#minimap .room'), null)
  await page.tap('#steps button:nth-child(3)')
  await page.waitForSelector('#steps button:nth-child(3)[aria-current=true]')
  assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/3')
  await page.reload()
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.tap('#start')
  assert.ok(Math.abs(await height() - 10.168) < 0.01)
  for (const [lang, label] of [['es','Arpa'], ['ca','Arpa'], ['en','Harp'], ['de','Harfe']]) {
    await page.select('#lang', lang)
    assert.equal(await page.$eval('#steps [aria-current=true]', b => b.title), label)
    assert.equal(await page.$eval('h1', el => el.textContent), label)
  }
  await page.tap('#leave')
  await page.waitForSelector('#observation[hidden]', { timeout: 4000 })
  assert.equal(new URL(page.url()).hash, '#harfe')
  assert.deepEqual(errors, [])
  console.log('Touch flight, keyboard steps, release and four localized control sets OK')
} finally {
  await browser.close()
  await server.close()
}
