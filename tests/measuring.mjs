import assert from 'node:assert/strict'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { freeMouse, begin } from './mouse.mjs'

const server = process.env.PAGE_URL ? null : await preview({ preview: { host: '127.0.0.1', port: 0 } })
const url = process.env.PAGE_URL || server.resolvedUrls.local[0]
const browser = await puppeteer.launch({ executablePath, headless: true, protocolTimeout: 240000 })
try {
  for (const compact of [true, false]) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await freeMouse(page)
    await page.setViewport(
      compact
        ? { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
        : { width: 1280, height: 720 },
    )
    await page.goto(url + '?messung=1&lang=de' + (compact ? '' : '&qualitaet=ultra#ort/8'))
    if (!compact) await begin(page, 180000)
    await page.waitForSelector('#measure-walk', { visible: true, timeout: 60000 })
    await page.click('#measure-walk')
    await page.waitForFunction(() => document.querySelector('#measure-walk').textContent.includes('Schließen'), {
      timeout: 160000,
    })
    const report = await page.$eval('#measure-walk', (b) => b.textContent)
    console.log(compact ? 'compact' : 'ultra', report)
    assert.match(report, /FPS.*P50.*P95.*P99/s)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  await server?.close()
}
