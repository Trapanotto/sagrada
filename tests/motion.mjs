import assert from 'node:assert/strict'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { watchCamera } from './flight.mjs'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.evaluateOnNewDocument(watchCamera)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  const key = k => page.keyboard.press(k)
  const system = value => page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value }])
  const help = async () => {
    await page.focus('#guide')
    await key('Enter')
    await page.waitForSelector('dialog[open] #motion', { visible: true })
  }
  const walk = async () => {
    await page.keyboard.down('w')
    const eyes = await page.evaluate(async () => {
      const samples = []
      for (let i = 0; i < 12; i++) {
        await new Promise(requestAnimationFrame)
        samples.push(readEye())
      }
      return samples
    })
    await page.keyboard.up('w')
    assert.ok(Math.hypot(...eyes.at(-1).map((v, i) => v - eyes[0][i])) > .01)
    const y = eyes.map(p => p[1])
    return Math.max(...y) - Math.min(...y)
  }
  await system('no-preference')
  await page.setViewport({ width: 640, height: 480 })
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht#ort/3')
  await begin(page)
  const normal = await walk()
  assert.ok(normal > .001, String(normal))
  await help()
  await page.select('#motion', 'steady')
  await page.setViewport({ width: 320, height: 640 })
  const descriptions = new Set()
  for (const lang of ['en', 'es', 'ca', 'de']) {
    await page.select('#lang', lang)
    descriptions.add(await page.$eval('#motion-help', el => el.textContent))
    assert.ok(await page.$eval('dialog', d => d.scrollWidth <= d.clientWidth), lang)
  }
  assert.equal(descriptions.size, 4)
  await key('Escape')
  const steady = await walk()
  console.log({ normal, steady })
  assert.ok(steady < .0001)
  await page.reload()
  await begin(page)
  await help()
  assert.equal(await page.$eval('#motion', el => el.value), 'steady')
  await page.select('#motion', 'reduced')
  await key('Escape')
  await page.waitForSelector('html[data-complete]', { timeout: 60000 })
  await page.evaluate(async () => {
    for (let i = 0; i < 65; i++) await new Promise(requestAnimationFrame)
  })
  const idle = await page.evaluate(async () => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    const methods = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']
    let count = 0
    for (const method of methods) {
      const draw = gl[method]
      gl[method] = function (...args) {
        count++
        return draw.apply(this, args)
      }
    }
    // Asynchronous detail and night textures may restart the refinement pass.
    let frames = 0, quiet = 0
    while (frames < 360 && quiet < 12) {
      const previous = count
      await new Promise(requestAnimationFrame)
      quiet = previous === count ? quiet + 1 : 0
      frames++
    }
    for (const method of methods) delete gl[method]
    return { frames, quiet }
  })
  console.log(idle)
  assert.equal(idle.quiet, 12)
  await help()
  await page.select('#motion', 'system')
  await page.waitForSelector('html:not(.steady-camera)')
  await system('reduce')
  await page.waitForSelector('html.steady-camera')
  const reducedText = await page.$eval('#motion-help', el => el.textContent)
  await page.select('#motion', 'steady')
  assert.equal(await page.$eval('#motion-help', el => el.textContent), reducedText)
  await system('no-preference')
  await page.waitForFunction(text => document.querySelector('#motion-help').textContent !== text, {}, reducedText)
  await page.select('#motion', 'system')
  await page.waitForSelector('html:not(.steady-camera)')
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } })
  })
  await page.reload()
  await begin(page)
  await help()
  await page.select('#motion', 'steady')
  await page.waitForSelector('html.steady-camera')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
