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
    const phases = ['photo', 'model', 'detail', 'ready']
    for (let round = 0; round < runs; round++) {
      for (const index of round % 2 ? [1, 0] : [0, 1]) {
        const context = await browser.createBrowserContext()
        try {
          const page = await context.newPage()
          const mobile = width === 390
          await page.setViewport({ width, height: mobile ? 844 : 800, isMobile: mobile, hasTouch: mobile })
          await page.setCacheEnabled(false)
          await page.evaluateOnNewDocument(() => {
            const times = window.startTimes = {}
            // Older builds can lack the miniature. Never wait for optional phases.
            addEventListener('DOMContentLoaded', async () => {
              const photo = document.getElementById('quick-photo')
              if (!photo) return
              try {
                await photo.decode()
                requestAnimationFrame(() => { times.photo = Math.round(performance.now()) })
              } catch {}
            }, { once: true })
            const observe = new MutationObserver(() => {
              const level = document.getElementById('mini')?.dataset.level
              if (level === '1') times.model ??= Math.round(performance.now())
              if (level === '2') times.detail ??= Math.round(performance.now())
              if (!document.querySelector('aside.ready #start:not([hidden])')) return
              times.ready = Math.round(performance.now())
              observe.disconnect()
            })
            observe.observe(document, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-level'] })
          })
          await page.goto(servers[index].resolvedUrls.local[0] + '?lang=de&qualitaet=leicht', { waitUntil: 'domcontentloaded' })
          await page.waitForFunction(() => window.startTimes.ready, { timeout: 180000 })
          const ms = await page.evaluate(() => window.startTimes)
          times[index].push(ms)
          console.log(width, index ? 'current' : 'baseline', ms, 'ms')
          await page.close()
        } finally {
          await context.close()
        }
      }
    }
    for (const phase of phases) {
      const [before, after] = times.map(series => {
        const samples = series.map(run => run[phase])
        if (!samples.every(Number.isFinite)) return null
        return samples.sort((a, b) => a - b)[Math.floor(runs / 2)]
      })
      const change = before && after ? ((after / before - 1) * 100).toFixed(1) + '%' : null
      console.log({ width, phase, before, after, change })
      if (before && after > 1.2 * before) console.warn('Startup regression over 20% at ' + width + ' px (' + phase + ')')
    }
  }
} finally {
  await browser.close()
  await Promise.all(servers.map(server => server.close()))
}
