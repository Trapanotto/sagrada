// Test the real public entry path. The smallest device and a slow connection
// must reach all the same controls without a second click or navigation.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'

const server = process.env.PAGE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = process.env.PAGE_URL || server.resolvedUrls.local[0]
const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 420000,
  args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = [], traffic = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', req => traffic.push(req.url()))
  page.on('console', m => {
    if (m.type() === 'error' || m.type() === 'warn' || m.type() === 'warning') console.log(m.text().slice(0,300))
  })
  await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 3, hasTouch: true, isMobile: true })
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 1 })
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2 })
    Object.defineProperty(navigator, 'connection', { value: { effectiveType: '3g', downlink: 1, saveData: true } })
    window.surface = null
    window.longFrames = []
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) window.longFrames.push(Math.round(entry.duration))
    }).observe({ type: 'longtask' })
    addEventListener('DOMContentLoaded', () => { window.surface = document.querySelector('body>canvas') })
  })
  await page.goto(url + '?lang=de', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#quick-walk[data-room=plaza]')
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + 'early.jpg' })
  await page.waitForSelector('canvas[data-world=lit]', { timeout: process.env.CI ? 360000 : 120000 })
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  const info = await page.evaluate(() => {
    const canvas = document.querySelector('body>canvas')
    return {
      initial: Math.round(performance.getEntriesByName('walk-ready')[0].startTime),
      detail: Math.round(performance.getEntriesByName('detail-ready')[0].startTime),
      same: window.surface === canvas && !canvas.inert && !document.querySelector('main').inert,
      pixels: canvas.width * canvas.height,
      place: document.querySelector('h1').textContent,
      gl: canvas.getContext('webgl2').getError(),
      longest: Math.max(0, ...window.longFrames),
    }
  })
  console.log(info)
  assert.ok(info.same && info.detail > info.initial)
  assert.ok(info.pixels <= 482000 && info.pixels > 0)
  assert.equal(info.place, 'Geburtsfassade')
  assert.equal(info.gl, 0)
  assert.equal(traffic.filter(url => /\/entry-[^/]+\.js$/.test(url)).length, 1)
  assert.ok(!traffic.some(url => /\/pack\/(fine|coarse)\/|\/portal\.sgz/.test(url)))
  for (const id of ['enter', 'menu', 'walks', 'clock', 'pad'])
    await page.waitForSelector('#' + id, { visible: true })
  if (process.env.SHOTS) {
    await new Promise(resolve => setTimeout(resolve, 1200))
    await page.screenshot({ path: process.env.SHOTS + 'lit.jpg' })
  }
  await page.tap('#menu')
  await page.waitForSelector('dialog[open]', { visible: true })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server?.close()
}
