// Executed after the Pages deployment, against its reported URL (including project path).
import { strict as assert } from 'node:assert'
import { setTimeout as wait } from 'node:timers/promises'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const base = new URL(process.env.PAGE_URL)
if (!base.pathname.endsWith('/')) base.pathname += '/'
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  // On Mesa the browser protocol must outlive the scene readiness check.
  protocolTimeout: process.env.CI ? 420000 : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Pages edges may still serve the previous HTML for a short time.
  for (let attempt = 1; attempt <= 10; attempt++) {
    const response = await page.goto(base + 'tour.html?lang=de&release=' + process.env.GITHUB_SHA, {
      waitUntil: 'domcontentloaded',
    })
    if (response.ok() && (await page.$('#offline'))) break
    if (attempt === 10) throw Error('Gallery unavailable after deployment')
    await wait(6000)
  }
  await page.waitForSelector('#photo[src]')
  await page.$eval('#photo', (image) => image.decode())
  await page.click('#offline')
  await page.waitForSelector('#basic:enabled', { visible: true, timeout: 30000 })
  await page.goto(base + '?lang=de&qualitaet=leicht#ort/8')
  await begin(page, process.env.CI ? 240000 : 120000)
  assert.equal(await page.$eval('h1', (el) => el.textContent), 'Geburtsfassade')
  assert.deepEqual(errors, [])
  await page.close()
} finally {
  await browser.close()
}
