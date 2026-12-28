import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { freeMouse } from './mouse.mjs'
import { watchCamera } from './flight.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await freeMouse(page)
  await page.evaluateOnNewDocument(watchCamera)
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const viewport = (width, height) => page.setViewport({ width, height, hasTouch: true })
  const ready = () => page.waitForSelector('#comparison[open][aria-busy=false] canvas', { timeout: 45000 })
  const key = (k) => page.keyboard.press(k)
  const clock = () => page.$eval('#clock time', (el) => el.textContent)
  const pose = () => page.evaluate(() => [...readEye(), ...readDirection(), readFov()])
  const open = async () => {
    await page.click('#clock')
    await page.click('#compare-light')
    await ready()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'split')
  }
  await viewport(960, 600)
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht#platz')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.click('#start')
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  const original = await pose()
  await open()
  assert.equal(await page.$eval('#reference-time', (el) => el.textContent), 'A · 08:00')
  assert.equal(await page.$eval('#alternate-time', (el) => el.textContent), 'B · 21:00')
  await page.evaluate(() => {
    const proto = WebGL2RenderingContext.prototype
    const draw = proto.drawArrays
    window.draws = 0
    proto.drawArrays = function (...args) {
      window.draws++
      return draw.apply(this, args)
    }
  })
  // Sample the same central band with the reference completely open and closed.
  const pixels = async (keyName) => {
    await key(keyName)
    const data = await page.screenshot({ type: 'png', encoding: 'base64' })
    return page.evaluate(async (data) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + data
      await image.decode()
      const ctx = new OffscreenCanvas(48, 24).getContext('2d')
      ctx.drawImage(image, 120, 130, 720, 320, 0, 0, 48, 24)
      return Array.from(ctx.getImageData(0, 0, 48, 24).data)
    }, data)
  }
  const day = await pixels('End')
  const night = await pixels('Home')
  const diff = day.reduce((sum, value, i) => sum + Math.abs(value - night[i]), 0) / day.length
  assert.ok(diff > 4, 'Two different exposures should be visible')
  await key('ArrowRight')
  assert.equal(await page.$eval('#split', (el) => el.value), '1')
  const drag = await page.touchscreen.touchStart(16, 300)
  await drag.move(700, 300)
  await drag.end()
  await page.waitForFunction(() => document.querySelector('#split').valueAsNumber > 60, { timeout: 3000 })
  await key('w')
  await key('m')
  assert.equal(await page.evaluate(() => window.draws), 0)
  assert.ok((await pose()).every((n, i) => Math.abs(n - original[i]) < 0.001))
  // Decode each downloaded JPEG while its object URL is live. A 37% split
  // exercises an off-centre cut and distinguishes screen from canvas pixels.
  await page.evaluate(() => {
    const click = HTMLAnchorElement.prototype.click
    HTMLAnchorElement.prototype.click = function () {
      if (this.download.endsWith('.jpg')) window.saved = { href: this.href, name: this.download }
      else click.call(this)
    }
  })
  for (const percent of [37, 0, 100, 'circle']) {
    const circular = percent === 'circle'
    if (circular) {
      await page.evaluate(() => { window.draws = 0 })
      await page.tap('#compare-lens')
      assert.equal(await page.evaluate(() => document.activeElement.id), 'lens-area')
      await key('ArrowRight')
      await key('ArrowUp')
      await key('=')
      assert.equal(await page.$eval('#lens-size', el => el.textContent), '24%')
      const box = () => page.$eval('#lens-area > div', el => {
        const r = el.getBoundingClientRect()
        return [r.x + r.width / 2, r.y + r.height / 2, r.width].map(Math.round)
      })
      assert.deepEqual(await box(), [499, 288, 288])
      await key('Home')
      await key('-')
      assert.deepEqual(await box(), [480, 300, 264])
      const finger = await page.touchscreen.touchStart(480, 300)
      await finger.move(576, 270)
      await finger.end()
      assert.deepEqual(await box(), [576, 270, 264])
      await page.mouse.move(576, 270)
      await page.mouse.wheel({ deltaY: -100 })
      await page.waitForFunction(() => document.querySelector('#lens-size').textContent === '24%')
      await page.mouse.wheel({ deltaY: 100 })
      await page.waitForFunction(() => document.querySelector('#lens-size').textContent === '22%')
      assert.equal(await page.evaluate(() => window.draws), 0)
    }
    await page.evaluate(value => {
      window.saved = null
      window.draws = 0
      if (value === 'circle') return
      const slider = document.querySelector('#split')
      slider.valueAsNumber = value
      slider.dispatchEvent(new Event('input'))
    }, percent)
    await page.tap('#compare-save')
    await page.waitForFunction(() => !!window.saved, { timeout: 5000 })
    const output = await page.evaluate(async () => {
      const blob = await (await fetch(saved.href)).blob()
      const image = await createImageBitmap(blob)
      const ctx = new OffscreenCanvas(48, 24).getContext('2d')
      const sx = image.width / 960, sy = image.height / 600
      ctx.drawImage(image, 120 * sx, 130 * sy, 720 * sx, 320 * sy, 0, 0, 48, 24)
      const size = [image.width, image.height]
      image.close()
      return { size, type: blob.type, name: saved.name, draws, pixels: Array.from(ctx.getImageData(0, 0, 48, 24).data) }
    })
    assert.deepEqual(output.size, await page.$eval('#comparison canvas', c => [c.width, c.height]))
    assert.equal(output.type, 'image/jpeg')
    assert.equal(output.name, 'sagrada-08-00-21-00-' + (circular ? 'circle-60-45-22' : percent) + '.jpg')
    assert.equal(output.draws, percent === 100 ? 0 : 1)
    let error = 0
    for (let i = 0; i < day.length; i++) {
      const x = 120 + (Math.floor(i / 4) % 48 + .5) * 15
      const y = 130 + (Math.floor(i / (4 * 48)) + .5) * 320 / 24
      const inReference = circular ? Math.hypot(x - 576, y - 270) < 132 : x < 960 * percent / 100
      const expected = inReference ? day : night
      error += Math.abs(expected[i] - output.pixels[i])
    }
    console.log('JPEG', percent, output.size, 'draws', output.draws, 'mean error', error / day.length)
    assert.ok(error / day.length < diff / 3)
  }
  await page.click('#compare-lens')
  assert.equal(await page.$eval('#split', s => s.value), '100')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'split')
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (done) {
      HTMLCanvasElement.prototype.toBlob = encode
      done(null)
    }
  })
  await page.click('#compare-save')
  assert.equal(await page.$eval('#compare-status', el => el.textContent), 'Das Foto ist nicht gelungen.')
  assert.ok(await page.$eval('#compare-save', b => !b.disabled))
  // A delayed encoder must not download after a cancelled comparison.
  await page.evaluate(() => {
    window.saved = null
    const encode = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (done) {
      HTMLCanvasElement.prototype.toBlob = encode
      window.finishExport = () => done(new Blob(['late']))
      window.outputCanvas = this
    }
  })
  await page.click('#compare-save')
  const reference = await page.$('#comparison canvas')
  await key('Escape')
  await page.waitForSelector('#comparison:not([open])')
  await page.evaluate(() => window.finishExport())
  assert.deepEqual(await page.evaluate(() => [window.saved, window.outputCanvas.width, window.outputCanvas.height]), [null, 0, 0])
  assert.equal(await clock(), '08:00')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'clock')
  assert.ok(await reference.evaluate((el) => !el.isConnected && !el.width && !el.height))
  await reference.dispose()
  for (const [lang, width, height, label] of [
    ['en', 640, 320, 'Compare'], ['es', 320, 640, 'Comparar'],
    ['ca', 390, 844, 'Compara'], ['de', 1120, 720, 'Vergleichen'],
  ]) {
    await viewport(width, height)
    await page.select('#lang', lang)
    await open()
    assert.equal(await page.$eval('#comparison', (d) => d.ariaLabel), label)
    assert.ok(await page.$eval('#comparison canvas', (el) => el.width * el.height <= 2073600))
    await page.tap('#compare-lens')
    await page.tap('#lens-size')
    assert.equal(await page.$eval('#lens-size', el => el.textContent), '28%')
    const blocked = await page.$$eval('#comparison button, #comparison select, #compare-hour', (els) => els.filter((el) => {
      const box = el.getBoundingClientRect()
      return !el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
    }).map((el) => el.id))
    assert.deepEqual(blocked, [])
    await page.focus('#compare-hour')
    await key('Home')
    await key('ArrowRight')
    await ready()
    assert.equal(await page.$eval('#compare-hour', (el) => el.ariaValueText), '07:15')
    await page.click('#compare-apply')
    assert.equal(await clock(), '07:15')
    assert.equal(await page.$('#comparison canvas'), null)
  }
  await open()
  await page.click('#compare-lens')
  await viewport(390, 844)
  await page.waitForFunction(() => {
    const copy = document.querySelector('#comparison canvas')
    return copy && copy.width < copy.height
  })
  await ready()
  assert.equal(await page.$eval('#lens-area > div', el => Math.round(el.getBoundingClientRect().width)), 172)
  await page.click('#compare-close')
  assert.equal(await clock(), '07:15')
  await viewport(960, 600)
  await page.evaluate(() => { location.hash = 'ort/7' })
  await page.waitForFunction(() => document.querySelector('h1').textContent === 'Glorienfassade')
  await open()
  const settings = () => page.evaluate(() => [
    document.querySelector('#sun [data-era][aria-pressed=true]').dataset.era,
    document.querySelector('#sun [data-season][aria-pressed=true]').dataset.season,
    document.querySelector('#rain').ariaPressed,
  ])
  const initial = ['2026', 'rundgang', 'false']
  assert.deepEqual(await settings(), initial)
  const writes = await page.evaluate(() => {
    const el = document.querySelector('#compare-hour')
    const observer = new MutationObserver(() => {})
    observer.observe(document.querySelector('#comparison'), { attributes: true, childList: true, subtree: true })
    for (let i = 0; i < 100; i++) {
      el.value = String(7 + i % 16)
      el.dispatchEvent(new Event('input'))
    }
    const count = observer.takeRecords().length
    observer.disconnect()
    return count
  })
  assert.ok(writes <= 2, 'Only busy and disabled should change before the next frame')
  await ready()
  assert.equal(await page.$eval('#alternate-time', (el) => el.textContent), 'B · 10:00')
  await page.tap('#compare-sync')
  await ready()
  assert.equal(await page.$eval('#alternate-time', (el) => el.textContent), 'B · 11:45')
  await page.select('#compare-era', 'complete')
  await ready()
  await page.focus('#split')
  const built = await pixels('Home')
  const construction = await pixels('End')
  const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length
  const changed = difference(built, construction)
  assert.ok(changed > 2, 'The two facades must look different under the same light')
  await page.select('#compare-season', 'winter')
  await ready()
  await page.focus('#split')
  const winter = await pixels('Home')
  const sunlight = difference(winter, built)
  assert.ok(sunlight > 1, 'The seasonal sun must change the scene')
  await page.tap('#compare-rain')
  await ready()
  assert.deepEqual(await settings(), initial)
  await key('Escape')
  assert.deepEqual(await settings(), initial)
  await open()
  await page.tap('#compare-sync')
  await page.select('#compare-era', 'complete')
  await page.select('#compare-season', 'winter')
  await page.tap('#compare-rain')
  await ready()
  await viewport(320, 640)
  await page.waitForFunction(() => document.querySelector('#comparison canvas')?.width === 320)
  await ready()
  assert.equal(await page.$eval('#reference-sky', (el) => el.textContent), 'Rundgang · 2026')
  assert.equal(await page.$eval('#alternate-sky', (el) => el.textContent), 'Winter · Vollendet · Nach dem Regen')
  await page.tap('#compare-apply')
  assert.equal(await clock(), '11:45')
  assert.deepEqual(await settings(), ['complete', 'winter', 'true'])
  await open()
  assert.equal(await page.$eval('#reference-sky', (el) => el.textContent), 'Winter · Vollendet · Nach dem Regen')
  await page.click('#compare-close')
  // A missing optional model must not leave the visitor stuck in a busy dialog.
  const network = await page.createCDPSession()
  await network.send('Network.enable')
  await network.send('Network.setCacheDisabled', { cacheDisabled: true })
  await network.send('Network.setBlockedURLs', { urls: ['*glory-*.js'] })
  await page.reload()
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.click('#start')
  await open()
  await page.select('#compare-era', 'complete')
  await page.waitForSelector('#comparison:not([open])')
  assert.equal(await page.$('#comparison canvas'), null)
  assert.equal(await page.$eval('#landing-hint', (el) => el.hidden), false)
  assert.deepEqual(await settings(), initial)
  assert.deepEqual(errors, [])
  console.log('100 slider inputs before the next frame:', writes, 'DOM mutations. Missing facade recovery OK')
  console.log('Same-hour pixel differences: facade', changed.toFixed(2), 'season', sunlight.toFixed(2))
  console.log('Light comparison: mean pixel difference', diff.toFixed(2), 'no scene draws while sliding, four languages, resize and release OK')
} finally {
  await browser.close()
  await server.close()
}
