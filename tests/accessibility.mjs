import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { freeMouse } from './mouse.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const findings = []
  const check = async (name) => {
    if (!(await page.evaluate(() => !!window.axe)))
      await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
    const violations = await page.evaluate(async () => {
      const { violations } = await window.axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
      return violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])
    })
    console.log(name, JSON.stringify(violations).slice(0, 1500))
    findings.push(...violations)
  }
  const base = server.resolvedUrls.local[0]
  await page.evaluateOnNewDocument(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...args)
    }
  })
  await page.goto(base + '?lang=de')
  await page.waitForSelector('#retry', { visible: true, timeout: 30000 })
  await page.click('#gallery-link')
  await page.waitForSelector('#photo')
  const key = (k) => page.keyboard.press(k)
  for (const [width, height] of [
    [320, 568],
    [1280, 800],
  ]) {
    await page.setViewport({ width, height })
    for (const lang of ['de', 'en', 'es', 'ca']) {
      await page.select('#lang', lang)
      await check(lang + ' ' + width)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
  }
  await page.focus('#offline')
  await key('Enter')
  await page.waitForSelector('#basic:enabled')
  await check('offline')
  await key('Escape')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'offline')
  await page.focus('nav a')
  await key('ArrowRight')
  await page.waitForSelector('nav a:nth-child(2)[aria-current=step]')
  await key('ArrowLeft')
  await page.waitForSelector('nav a:nth-child(1)[aria-current=step]')
  assert.equal(findings.length, 0)
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
