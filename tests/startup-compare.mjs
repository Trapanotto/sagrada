// Alternate the order to distribute browser warm-up and thermal drift across both builds.
import { preview } from 'vite'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'

const runs = Number(process.env.RUNS || 5)
assert.ok(Number.isInteger(runs) && runs > 0 && runs % 2 === 1, 'Choose an odd number of trials')
assert.ok(process.argv[2], 'Pass the directory containing the previous production build')
const roots = [resolve(process.argv[2]), resolve('dist')]
assert.notEqual(...roots)
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const servers = []
try {
  for (const outDir of roots) {
    servers.push(await preview({
      configFile: false, build: { outDir }, preview: { port: 0, host: '127.0.0.1' },
    }))
  }
  for (const width of [390, 1280]) {
    const times = [[], []]
    for (let round = 0; round < runs; round++) {
      for (const index of round % 2 ? [1, 0] : [0, 1]) {
        const context = await browser.createBrowserContext()
        try {
          const page = await context.newPage()
          const mobile = width === 390
          await page.setViewport({ width, height: mobile ? 844 : 800, isMobile: mobile, hasTouch: mobile })
          await page.setCacheEnabled(false)
          await page.evaluateOnNewDocument(() => {
            const observe = new MutationObserver(() => {
              if (!document.querySelector('aside.ready #start:not([hidden])')) return
              window.readyTime = Math.round(performance.now())
              observe.disconnect()
            })
            observe.observe(document, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] })
          })
          await page.goto(servers[index].resolvedUrls.local[0] + '?lang=de&qualitaet=leicht', { waitUntil: 'domcontentloaded' })
          await page.waitForFunction(() => window.readyTime, { timeout: 180000 })
          const ms = await page.evaluate(() => window.readyTime)
          times[index].push(ms)
          console.log(width, index ? 'current' : 'baseline', ms, 'ms')
          await page.close()
        } finally {
          await context.close()
        }
      }
    }
    const [before, after] = times.map(series => series.sort((a, b) => a - b)[Math.floor(runs / 2)])
    console.log({ width, before, after, change: ((after / before - 1) * 100).toFixed(1) + '%' })
    if (after > 1.2 * before) console.warn('Startup regression over 20% at ' + width + ' px')
  }
} finally {
  await browser.close()
  await Promise.all(servers.map(server => server.close()))
}
