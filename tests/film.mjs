import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  protocolTimeout: 45000,
  args: ['--enable-unsafe-swiftshader'],
})
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await page.setViewport({ width: 1120, height: 700 })
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht&lang=de')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 120000 })
  const click = (selector) => page.click(selector)
  const key = (k) => page.keyboard.press(k)
  const progress = () => page.$eval('.film-track i', (el) => el.style.transform)
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + name + '.jpg', quality: 91 })
  }
  const fits = () =>
    page.$eval('#film', (el) => {
      const targets = el.querySelectorAll('button:not(:disabled), h2, p')
      return (
        el.scrollWidth <= innerWidth &&
        [...targets].every((button) => {
          const r = button.getBoundingClientRect()
          return (
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button
          )
        })
      )
    })
  await click('#start-tour')
  for (const [i, cover] of ['licht', 'aufstieg', 'stadt', 'krypta', 'skulptur', 'gewoelbe'].entries()) {
    if (i) await key('g')
    await click('#choices article:nth-child(' + (i + 1) + ') .pick-stop')
    if (!i) await shot('itinerary')
    await click('#show-film')
    await page.waitForSelector('#film:not([hidden])', { timeout: 5000 })
    assert.equal(new URL(page.url()).hash, '#rundgang/' + cover + '/1')
    assert.ok(await page.$eval('main', (el) => el.hidden))
    assert.equal(await page.evaluate(() => document.pointerLockElement), null)
    if (!i) {
      await page.waitForFunction(
        () => parseFloat(document.querySelector('.film-track i').style.transform.slice(7)) > 0.04,
      )
      await shot('desktop')
      await key('Space')
      const value = await progress()
      await new Promise((resolve) => setTimeout(resolve, 300))
      assert.equal(await progress(), value)
      for (const [width, height] of [
        [390, 844],
        [568, 320],
        [320, 568],
      ]) {
        await page.setViewport({ width, height })
        await shot('size-' + width)
        assert.ok(await fits(), 'controls at ' + width)
      }
      await page.setViewport({ width: 1120, height: 700 })
      await click('#film-toggle')
      await page.waitForFunction(
        (v) => document.querySelector('.film-track i').style.transform !== v,
        {},
        value,
      )
      await page.waitForFunction(() => location.hash.endsWith('/2'), { timeout: 45000 })
      await key('ArrowLeft')
    }
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    assert.equal(await page.$eval('#film-toggle', (e) => e.title), 'Weiter')
    for (let j = 1; j <= 5; j++) {
      if (j > 1) await key('ArrowRight')
      assert.equal(new URL(page.url()).hash, '#rundgang/' + cover + '/' + j)
      assert.equal(
        await page.$eval('#film-title', (e) => e.textContent),
        await page.$eval('h1', (e) => e.textContent),
      )
      assert.ok(await fits())
    }
    if (i === 0) await key('Escape')
    else await click('#film-next')
    assert.ok(await page.$eval('#film', (el) => el.hidden))
    assert.ok(await page.$eval('main', (el) => !el.hidden))
    assert.ok(await page.$eval('body > canvas', (el) => !el.inert))
    console.log(cover, 'ok')
  }
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true })
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht&lang=es')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 120000 })
  await page.tap('#start-tour')
  await page.tap('#choices .pick-stop')
  await page.tap('#show-film')
  await page.waitForSelector('html.steady-camera #film:not([hidden])')
  assert.equal(await page.$eval('.film-shade', (el) => el.style.opacity), '0')
  assert.match(await page.$eval('#film p', (el) => el.textContent), /Por la tarde/)
  assert.ok(await fits())
  await page.tap('#film-toggle')
  for (let n = 0; n < 4; n++) await page.tap('#film-next')
  await page.tap('#film-toggle')
  await page.waitForSelector('#film[hidden]', { timeout: 45000 })
  assert.equal(new URL(page.url()).hash, '#rundgang/licht/5')
  assert.ok(await page.$eval('main', (el) => !el.hidden))
  assert.deepEqual(errors, [])
  console.log('Spanish touch playback, reduced motion and automatic finish OK')
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
