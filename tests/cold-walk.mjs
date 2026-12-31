import { executablePath } from './browser.mjs'
import puppeteer from 'puppeteer-core'
import assert from 'node:assert/strict'
import { preview } from 'vite'
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  const rows = []
  for (let i = 0; i < 5; i++) {
    const context = await browser.createBrowserContext()
    const page = await context.newPage()
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
      Object.defineProperty(navigator, 'deviceMemory', { value: 2 })
    })
    await page.setCacheEnabled(false)
    await page.emulateNetworkConditions({ download: 500000, upload: 125000, latency: 100 })
    await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#quick-walk[data-room=plaza]')
    const row = await page.evaluate(async () => {
      const ready = performance.getEntriesByName('walk-ready')[0].startTime
      const resources = [
        ...performance.getEntriesByType('resource'),
        ...performance.getEntriesByType('navigation'),
      ].filter((x) => x.responseEnd <= ready)
      const bytes = resources.reduce((s, r) => s + r.encodedBodySize, 0)
      const plaza = resources.filter(r => r.name.includes('/walk-plaza-'))
      if (plaza.length !== 1 || !plaza[0].encodedBodySize) throw Error('Missing or duplicate plaza transfer')
      if (document.querySelector('main,dialog')) throw Error('Full UI mounted before upgrade')
      return { ready: Math.round(ready), bytes }
    })
    assert.ok(row.bytes < 95000)
    rows.push(row.ready)
    console.log(row)
    await context.close()
  }
  console.log('median', rows.sort((a, b) => a - b)[2])
} finally {
  await browser.close()
  await server.close()
}
