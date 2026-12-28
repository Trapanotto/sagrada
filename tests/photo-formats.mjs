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
  await page.setViewport({ width: 960, height: 600 })
  await page.goto(base + '#ort/3')
  await begin(page)
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  const frame = () => page.$eval('#photo-frame', (el) => {
    const { x, y, width, height } = el.getBoundingClientRect()
    return [x, y, width, height]
  })
  const original = await camera()
  const checkPose = async (expected) => assert.ok((await camera()).every((n, i) => Math.abs(n - expected[i]) < 0.001))
  const format = async (value) => {
    await click('#guide')
    await page.select('#photo-format', value)
    await key('Escape')
  }
  const shoot = async (selector = '#photo') => page.evaluate(async button => {
    const oldClick = HTMLAnchorElement.prototype.click
    const oldBlob = HTMLCanvasElement.prototype.toBlob
    let fov
    try {
      HTMLCanvasElement.prototype.toBlob = function (...args) {
        fov = window.readFov()
        return oldBlob.apply(this, args)
      }
      const result = new Promise((resolve) => {
        HTMLAnchorElement.prototype.click = function () {
          resolve({ url: this.href, name: this.download })
        }
      })
      document.querySelector(button).click()
      const { url, name } = await result
      const blob = await (await fetch(url)).blob()
      const image = await createImageBitmap(blob)
      const size = [image.width, image.height]
      image.close()
      return { name, size, fov, type: blob.type }
    } finally {
      HTMLAnchorElement.prototype.click = oldClick
      HTMLCanvasElement.prototype.toBlob = oldBlob
    }
  }, selector)
  await key('x')
  await page.keyboard.down('Shift')
  await key('o')
  await page.keyboard.up('Shift')
  assert.deepEqual(await frame(), [0, 30, 960, 540])
  assert.ok(await page.$eval('#thirds', (el) => el.offsetHeight === 540))
  const wide = await shoot()
  assert.deepEqual(wide.size, [2560, 1440])
  assert.equal(wide.type, 'image/jpeg')
  assert.match(wide.name, /-16x9\.jpg$/)
  const rad = Math.PI / 360
  assert.ok(Math.abs(Math.tan(wide.fov * rad) / Math.tan(original.at(-1) * rad) - 0.9) < 0.001, JSON.stringify(wide))
  await checkPose(original)
  await format('9:16')
  assert.deepEqual(await frame(), [311.25, 0, 337.5, 600])
  const vertical = await shoot()
  assert.deepEqual(vertical.size, [1440, 2560])
  assert.match(vertical.name, /-9x16\.jpg$/)
  assert.ok(Math.abs(vertical.fov - original.at(-1)) < 0.001)
  await checkPose(original)
  await page.setViewport({ width: 360, height: 640 })
  await page.waitForFunction(() => document.querySelector('canvas').width === 360)
  await format('21:9')
  const mobile = await camera()
  const [, top, width, height] = await frame()
  assert.ok(width === 360 && Math.abs(height - 360 * 9 / 21) < 0.1 && Math.abs(2 * top + height - 640) < 0.1)
  await key('o')
  await page.waitForFunction(() => document.querySelector('#capture progress').value > 0)
  assert.ok(await page.$eval('#photo-frame', (el) => el.hidden))
  await key('Escape')
  await page.waitForSelector('#capture:not([open])')
  await checkPose(mobile)
  assert.equal((await frame())[2], 360)
  await key('x')
  assert.deepEqual(await frame(), [0, 0, 360, 640])
  await click('#guide')
  for (const [lang, label] of [['de', 'Bildschirm'], ['en', 'Screen'], ['es', 'Pantalla'], ['ca', 'Pantalla']]) {
    await page.select('#lang', lang)
    assert.equal(await page.$eval('#photo-format', (el) => el.selectedOptions[0].text), label)
    assert.ok(await page.$eval('#sight-format', (el, word) => el.ariaLabel.endsWith(word), label))
    assert.equal(await page.$eval('#sight-photo', el => el.ariaLabel), await page.$eval('#photo', el => el.ariaLabel))
    assert.ok(await page.$eval('dialog', (el) => el.scrollWidth <= el.clientWidth))
  }
  await page.select('#lang', 'de')
  await key('Escape')
  await page.setViewport({width: 320, height: 640})
  await page.evaluate(() => location.hash = 'ort/8')
  await page.waitForFunction(() => document.querySelector('h1').textContent === 'Geburtsfassade')
  const exterior = await camera()
  await key('m')
  await click('#near-toggle')
  await click('#sight-toggle')
  await click('#sight-pins [data-hash="#madonna"]')
  await click('#sight-zoom')
  await click('#sight-optics [data-scale="8"]')
  const zoomed = await camera()
  assert.ok(Math.abs(Math.tan(exterior.at(-1)*rad)/Math.tan(zoomed.at(-1)*rad) - 8) < .001)
  await click('#sight-format')
  assert.equal(await page.$eval('#sight-format', b => b.textContent), '16:9')
  await key('x')
  assert.equal(await page.$eval('#sight-format', b => b.textContent), '3:2')
  assert.equal(await page.$eval('#photo-frame', el => getComputedStyle(el).visibility), 'visible')
  await click('#sight-grid')
  assert.ok(await page.$eval('#thirds', el => el.hidden))
  await page.keyboard.down('Shift')
  await key('o')
  await page.keyboard.up('Shift')
  assert.ok(await page.$eval('#sight-grid', el => el.ariaPressed === 'true'))
  assert.ok(await page.$$eval('#sight-optics button', buttons => buttons.every(b => {
    const r = b.getBoundingClientRect()
    return b.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2))
  })))
  await page.focus('#sight-photo')
  await key('o')
  await page.waitForSelector('#capture[open]')
  await key('Escape')
  await page.waitForSelector('#capture:not([open])')
  await checkPose(zoomed)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'sight-photo')
  const detail = await shoot('#sight-photo')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'sight-photo')
  assert.equal(detail.type, 'image/jpeg')
  assert.match(detail.name, /^sagrada-maria-mit-kind-8x-\d\d-\d\d-3x2\.jpg$/)
  assert.ok(Math.abs(detail.size[0] / detail.size[1] - 1.5) < .001)
  assert.ok(Math.abs(Math.tan(detail.fov*rad)/Math.tan(zoomed.at(-1)*rad) - 1/3) < .001)
  assert.ok(await page.$eval('#sight-message', el => !el.hidden && el.textContent === 'Foto gespeichert'))
  await checkPose(zoomed)
  await key('Escape')
  await checkPose(exterior)
  await click('#close')
  assert.equal(await page.$eval('#photo-frame', el => getComputedStyle(el).visibility), 'visible')
  assert.equal(await page.$eval('#photo-format', el => el.value), '3:2')
  console.log('Binoculars JPEG', detail)
  assert.deepEqual(errors, [])
  console.log('JPEG frames, WebGL camera, mobile resize, cancellation, four languages OK', wide, vertical)
} finally {
  await browser.close()
  await server.close()
}
