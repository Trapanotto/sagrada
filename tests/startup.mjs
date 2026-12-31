import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { gzipSync } from 'node:zlib'
import { existsSync, readFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { freeMouse } from './mouse.mjs'

// Count actual HTTP responses, including the requests made inside workers.
// Resource Timing in the page alone misses the largest models.
const requests = []
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  const file = path === '/' ? '/index.html' : path
  if (!/^\/(assets|pack|atelier|views|walks|bereiche)\/[-\w./]+$|^\/(index\.html|app\.webmanifest|icon-(192|512)\.png)$/.test(file))
    return res.writeHead(404).end()
  const type = { webmanifest: 'application/manifest+json', png: 'image/png', js: 'application/javascript', css: 'text/css', html: 'text/html' }[file.split('.').pop()]
  if (!existsSync('dist' + file)) return res.writeHead(404).end()
  let data = readFileSync('dist' + file)
  if (type) {
    data = gzipSync(data)
    res.setHeader('Content-Encoding', 'gzip')
  }
  res.setHeader('Content-Type', type || 'application/octet-stream')
  requests.push({ file, bytes: data.length })
  res.end(data)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = 'http://127.0.0.1:' + server.address().port + '/'
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  // On Mesa the browser protocol must outlive the scene readiness check.
  protocolTimeout: process.env.CI ? 420000 : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const scenarios = [
    [390, false],
    [1280, false],
    [390, true],
  ]
  const repeats = Number(process.env.RUNS || 1)
  assert.ok(Number.isInteger(repeats) && repeats > 0 && repeats % 2 === 1, 'Use an odd number of runs')
  const timings = new Map()
  for (let i = 0; i < repeats * scenarios.length; i++) {
    const [width, slow] = scenarios[i % scenarios.length]
    requests.length = 0
    const page = await browser.newPage()
    if (process.env.CI) {
      page.on('requestfailed', r => console.log('Request failed', r.url().slice(0, 120), r.failure()))
      page.on('error', e => console.error('Page crashed', e))
      page.on('console', m => {
        if (m.type() !== 'error') console.log(m.text().slice(0, 200))
      })
      await page.evaluateOnNewDocument(() => {
        setInterval(() => console.log('Startup', document.visibilityState,
          document.querySelector('#percent')?.textContent, document.querySelector('aside [role=status]')?.textContent,
          document.querySelector('aside')?.className, document.querySelector('#start')?.hidden), 10000)
      })
    }
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e)
      errors.push(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 200))
    })
    await freeMouse(page)
    await page.setViewport({
      width,
      height: width === 390 ? 844 : 800,
      hasTouch: width === 390,
      isMobile: width === 390,
    })
    await page.setCacheEnabled(false)
    if (slow) await page.emulateNetworkConditions({ download: 500000, upload: 125000, latency: 100 })
    await page.evaluateOnNewDocument(() => {
      new MutationObserver(() => {
        const level = document.getElementById('mini')?.dataset.level
        if (level) window['model' + level] ??= Math.round(performance.now())
      }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-level'] })
      addEventListener('DOMContentLoaded', async () => {
        await document.querySelector('#quick-photo').decode()
        requestAnimationFrame(() => { window.previewAt = Math.round(performance.now()) })
      }, { once: true })
    })
    await page.goto(url + '?schnell=0', { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(() => window.previewAt)
    const preview = await page.evaluate(() => window.previewAt)
    await page.waitForSelector('aside.ready #start, #retry:not([hidden])', { visible: true, timeout: process.env.CI ? 150000 : 60000 })
    const time = Math.round(await page.evaluate(() => performance.now()))
    const key = slow ? '4 Mbit/s' : width + ' px'
    if (!timings.has(key)) timings.set(key, [])
    timings.get(key).push(time)
    const bytes = requests.reduce((n, r) => n + r.bytes, 0)
    const models = await page.evaluate(() => [window.model1, window.model2])
    console.log({ width, slow, preview, models, time, bytes, requests: requests.length })
    for (const path of ['textures.pack', 'portraits.sgz', 'portal-preview.sgz', 'familia-preview.sgz', 'indirect.sgz', 'sky-preview.sgz'])
      assert.equal(requests.filter(r => r.file.endsWith('/' + path)).length, 1, path)
    if (width === 390) {
      assert.ok(models[0], 'Mobile preview should remain interactive')
      assert.ok(!requests.some(r => r.file.endsWith('/mini-v2-1.gzbin')))
      assert.ok(bytes < 2_000_000, 'Mobile startup exceeds 2 MB')
    }
    if (process.env.DETAIL) console.table(requests)
    assert.ok(bytes < 2_500_000, 'Initial compressed transfer exceeds 2.5 MB')
    assert.ok(requests.length < 40)
    assert.ok(!requests.some((r) => /\/(fine|coarse)\/|\/(familia(-light)?|portal|sky(-light)?)\.sgz/.test(r.file)))
    assert.deepEqual(errors, [])
    assert.equal(await page.$eval('#retry', (e) => e.hidden), true)
    await page.click('#start')
    await page.waitForSelector('aside[hidden]')
    await page.close()
  }
  for (const [key, times] of timings) {
    const sorted = times.slice().sort((a, b) => a - b)
    console.log(key, 'median', sorted[Math.floor(times.length / 2)], 'ms')
  }

  // Hold both the renderer and texture pack to prove selection works without either.
  const page = await browser.newPage()
  await freeMouse(page)
  if (process.env.CI) page.setDefaultTimeout(150000)
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setRequestInterception(true)
  let resume, renderer
  page.on('request', (request) => {
    if (!renderer && /\/entry-[^/]+\.js$/.test(request.url())) renderer = () => request.continue()
    else if (request.url().endsWith('/textures.pack') && !resume) resume = () => request.continue()
    else void request.continue()
  })
  requests.length = 0
  await page.goto(url + '?qualitaet=leicht&lang=de', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#first-place option[value="#ort/3"]')
  await page.$eval('#quick-photo', img => img.decode())
  await page.waitForSelector('#quick-view.model #mini[data-level="1"]', { visible: true, timeout: 15000 })
  await page.tap('[data-magnify="1.25"]')
  await page.waitForSelector('#quick-view.model #mini[data-level="2"]', { visible: true, timeout: 15000 })
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + 'quick.jpg' })
  await page.tap('#quick-next')
  await page.waitForSelector('#quick-photo[src$="licht-1.webp"]')
  assert.equal(new URL(page.url()).hash, '#ort/1')
  await page.tap('#quick-prev')
  await page.waitForFunction(() => location.hash === '')
  await page.select('#first-place', '#ort/3')
  await page.waitForSelector('#quick-photo[src$="licht-3.webp"]')
  await page.click('#save-data')
  await page.click('#start-lang [lang=en]')
  assert.equal(await page.$eval('aside p', el => el.textContent), 'Building the basilica')
  assert.equal(await page.$eval('#first-place', el => el.value), '#ort/3')
  assert.equal(await page.$eval('#save-data', el => el.checked), true)
  assert.ok(resume)
  assert.equal(await page.$eval('#gallery-link', a => a.hash), '#rundgang/licht/3')
  assert.ok(renderer)
  await Promise.all([renderer(), resume()])
  await page.waitForSelector('aside.ready')
  for (const lang of ['en', 'ca', 'es', 'de']) {
    await page.click('#start-lang [data-lang="' + lang + '"]')
    assert.match(
      await page.$eval('#save-label', (e) => e.textContent),
      { en: /Save data/, ca: /Estalvia/, es: /Ahorrar/, de: /Daten sparen/ }[lang],
    )
  }
  await page.click('#start')
  await page.waitForSelector('html[data-complete]')
  assert.equal(await page.$eval('h1', (e) => e.innerText), 'Vierung')
  assert.ok(!requests.some((r) => /\/(fine|coarse)\/|\/(familia(-light)?|portal|sky(-light)?)\.sgz/.test(r.file)))
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.waitForSelector('aside.ready')
  assert.equal(await page.$eval('#save-data', (e) => e.checked), true)
  await page.click('#save-data')
  await page.click('#start')
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  assert.ok(requests.some((r) => r.file.includes('coarse/marble_01')))
  assert.ok(!requests.some((r) => r.file.includes('bark_platanus') || r.file.endsWith('/portal.sgz')))
  await page.evaluate(() => {
    location.hash = '#ort/8'
  })
  await page.waitForFunction(() =>
    performance.getEntriesByType('resource').some((r) => r.name.includes('coarse/bark_platanus')),
  )
  assert.ok(requests.some((r) => r.file.endsWith('/portal.sgz')))
  assert.ok(requests.some((r) => r.file.endsWith('/familia-light.sgz')))
  assert.deepEqual(errors, [])
  console.log('Early selection, localized data saver, persistence and location-based detail OK')
} finally {
  await browser.close()
  server.close()
}
