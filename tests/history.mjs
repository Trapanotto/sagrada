import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  protocolTimeout: 45000,
  args: ['--enable-unsafe-swiftshader'],
})
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 200))
  })
  await freeMouse(page)
  await page.setViewport({ width: 1024, height: 700 })
  await page.goto(server.resolvedUrls.local[0] + '?lang=de&qualitaet=leicht#rundgang/licht/1')
  await begin(page)
  const click = (s) => page.click(s)
  const key = (k) => page.keyboard.press(k)
  const active = () => page.$eval('.history-years [aria-pressed=true]', (el) => el.textContent)
  const frame = async (name) => {
    await page.evaluate(async () => {
      for (let i = 0; i < 16; i++) await new Promise(requestAnimationFrame)
    })
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + name + '.jpg', quality: 91 })
  }
  const fits = () =>
    page.$$eval('#history-view button', (buttons) =>
      buttons.every((b) => {
        const box = b.getBoundingClientRect()
        return (
          box.right <= innerWidth &&
          box.bottom <= innerHeight &&
          b.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
        )
      }),
    )
  const original = () =>
    page.evaluate(() => [
      location.hash,
      document.querySelector('h1').textContent,
      document.querySelector('time').textContent,
      document.querySelector('#sun [data-era][aria-pressed=true]').dataset.era,
    ])
  const start = await original()
  await click('#toolbox-toggle')
  await click('#history-open')
  await page.waitForSelector('#history-view:not([hidden])', { timeout: 4000 })
  const years = ['1882', '1925', '1952', '1976', '2010', '2021', '2023', '2026', 'Entwurf']
  for (const [i, year] of years.entries()) {
    if (i) await key('ArrowRight')
    assert.equal(await active(), year)
    if (i === 8)
      await page.waitForFunction(() =>
        document.querySelector('#history-view p').textContent.startsWith('Entwurf'),
      )
    await frame(year)
    assert.ok(await fits())
    console.log(year)
  }
  await click('#history-turn')
  await frame('turn')
  await key('Home')
  await click('#history-play')
  await page.waitForFunction(() => document.querySelector('#history-view strong').textContent === '1925', {
    timeout: 15000,
  })
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await page.$eval('#history-play', (e) => e.ariaPressed), 'false')
  await key('Escape')
  assert.deepEqual(await original(), start)
  await page.keyboard.down('Shift')
  await key('h')
  await page.keyboard.up('Shift')
  await key('End')
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [568, 320],
    [844, 390],
  ]) {
    await page.setViewport({ width, height })
    await frame('mobile' + width)
    assert.ok(await fits(), String(width))
  }
  await click('#history-close')
  assert.deepEqual(await original(), start)
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true })
  await page.goto(server.resolvedUrls.local[0] + '?lang=ca&qualitaet=leicht#ort/7')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 120000 })
  await page.tap('#start')
  await page.tap('#toolbox-toggle')
  await page.tap('#history-open')
  await page.waitForSelector('#history-view:not([hidden])')
  assert.equal(await page.$eval('#history-title', (e) => e.textContent), 'Viatge en el temps')
  await page.tap('.history-years button:nth-child(6)')
  assert.equal(await active(), '2021')
  await page.tap('#history-turn')
  assert.ok(await fits())
  await page.tap('#history-close')
  assert.ok(await page.$eval('main', (e) => !e.hidden))
  assert.deepEqual(errors, [])
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
