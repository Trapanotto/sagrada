import { checkAccessibility } from './axe.mjs'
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
  const base = server.resolvedUrls.local[0]
  await page.evaluateOnNewDocument(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : original.call(this, type, ...args)
    }
  })
  const detail = '#rundgang/stadt/2/hoffnungsportal/detail'
  await page.goto(base + '?lang=de' + detail)
  await page.waitForSelector('#retry', { visible: true, timeout: 30000 })
  await page.setViewport({ width: 320, height: 568 })
  await page.click('#start-lang [lang=en]')
  assert.match(await page.$eval('aside p', el => el.textContent), /Loading failed/)
  assert.equal(await page.$eval('#gallery-link', a => a.search + a.hash), '?lang=en' + detail)
  await checkAccessibility(page, 'WebGL fallback')
  await page.click('#gallery-link')
  await page.waitForSelector('#photo[src$="stadt-2.webp"]')
  assert.equal(await page.$eval('#explore', a => a.hash), detail)
  await page.select('#lang', 'es')
  assert.equal(await page.$eval('#explore', a => a.search + a.hash), '?lang=es' + detail)
  await page.select('#route', '0')
  await page.waitForSelector('#photo[src$="licht-1.webp"]')
  const key = (k) => page.keyboard.press(k)
  for (const [width, height] of [
    [320, 568],
    [1280, 800],
  ]) {
    await page.setViewport({ width, height })
    for (const lang of ['de', 'en', 'es', 'ca']) {
      await page.select('#lang', lang)
      await checkAccessibility(page, lang + ' ' + width)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
  }
  await page.focus('#offline')
  await key('Enter')
  await page.waitForSelector('#basic:enabled')
  await checkAccessibility(page, 'offline')
  await key('Escape')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'offline')
  await page.focus('nav a')
  await key('ArrowRight')
  await page.waitForSelector('nav a:nth-child(2)[aria-current=step]')
  await page.waitForSelector('nav a[aria-current=step]:focus')
  await key('Enter')
  assert.equal(await page.evaluate(() => location.hash), '#rundgang/licht/2')
  await key('ArrowLeft')
  await page.waitForSelector('nav a:nth-child(1)[aria-current=step]')
  await page.focus('#next')
  await key('Enter')
  await page.waitForSelector('#previous:enabled')
  await page.focus('#previous')
  await key('Enter')
  await page.waitForSelector('#next:focus')
  for (const [i, cover] of ['licht', 'aufstieg', 'stadt', 'krypta', 'skulptur', 'gewoelbe'].entries()) {
    await page.evaluate(c => { location.hash = '#rundgang/' + c + '/5' }, cover)
    await page.waitForSelector('nav[data-route="' + cover + '"] a:nth-child(5)[aria-current=step]')
    await page.focus('nav a:nth-child(5)')
    if (i === 5) break
    await key('ArrowRight')
    await page.waitForSelector('nav a:first-child[aria-current=step]:focus')
    assert.equal(await page.$eval('#route', el => el.selectedIndex), i + 1)
    await key('ArrowLeft')
    await page.waitForSelector('nav a:nth-child(5)[aria-current=step]:focus')
  }
  await key('ArrowLeft')
  await page.waitForSelector('#next:enabled')
  await page.focus('#next')
  await key('Enter')
  await page.waitForSelector('#previous:focus')
  console.log('Portal fallback, language, focus, Enter and all route boundaries OK')
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
