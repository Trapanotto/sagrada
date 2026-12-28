import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await freeMouse(page)
  const base = server.resolvedUrls.local[0]
  await page.goto(base + '?qualitaet=leicht#ort/3')
  await begin(page)
  await page.evaluate(() => {
    window.print = () => { window.printCalled = true }
  })
  for (const lang of ['de', 'en', 'es', 'ca']) {
    await page.select('#lang', lang)
    await page.keyboard.press('g')
    for (const [i, cover] of ['licht', 'aufstieg', 'stadt', 'krypta', 'skulptur', 'gewoelbe'].entries()) {
      await page.click('#choices article:nth-child(' + (i + 1) + ') .pick-stop')
      await page.$$eval('#itinerary-list img', images => Promise.all(images.map(img => img.decode())))
      await page.click('#walk-map-toggle')
      await page.click('#print-walk')
      assert.ok(await page.evaluate(() => { const called = window.printCalled; window.printCalled = false; return called }))
      const pdf = Buffer.from(await page.pdf({preferCSSPageSize: true})).toString('latin1')
      assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, 1, lang + cover)
      const box = /\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/.exec(pdf)
      assert.ok(box && Math.abs(+box[1] - 595) < 2 && Math.abs(+box[2] - 842) < 2, 'A4 portrait')
      const links = [...pdf.matchAll(/\/URI\s*\(([^)]+)\)/g)].map(m => m[1])
      for (let j = 1; j <= 5; j++) assert.ok(links.includes(base + '?lang=' + lang + '#rundgang/' + cover + '/' + j), lang + cover + j)
      assert.equal(pdf.match(/\/Subtype \/Image\b/g)?.length, 5)
      assert.ok(!pdf.includes('qualitaet='))
      assert.ok(await page.$('#walk-sheet:empty'))
      assert.equal(await page.$$eval('#itinerary-list button:not([hidden])', cards => cards.length), 1)
      await page.click('#back-to-walks')
    }
    await page.keyboard.press('Escape')
  }
  assert.deepEqual(errors, [])
  console.log('24 tour sheets, one page each, five images and five localized direct links OK')
} finally {
  await browser.close()
  await server.close()
}
