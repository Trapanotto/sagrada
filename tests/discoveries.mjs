import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse, loose } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const base = server.resolvedUrls.local[0] + '?qualitaet=leicht'
  const key = (k) => page.keyboard.press(k)
  const click = (s) => page.click(s)
  const counts = () => page.$eval('#explored', (el) => [el.value, el.max])
  const search = async (text) => page.$eval('#find-place', (el, q) => {
    el.value = q
    el.dispatchEvent(new Event('input'))
  }, text)
  const surprise = async () => {
    await click('#surprise')
    await loose(page)
    await key('m')
    return new URL(page.url()).hash
  }
  await page.setViewport({ width: 1040, height: 770 })
  await page.goto(base + '#harfe')
  await begin(page)
  await key('m')
  const total = await page.$$eval('#links [data-index], #links [data-street], #studies button', (els) => els.length)
  assert.deepEqual(await counts(), [1, total])
  assert.equal(await page.$$eval('#links .visited', (els) => els.length), 0)
  assert.equal(await page.$eval('#studies [aria-current=true]', (el) => el.textContent), 'Harfe')
  assert.match(await page.$eval('#areas button:nth-child(2) b', (el) => el.textContent), /^1 \/ /)
  const writes = await page.evaluate(() => {
    const observer = new MutationObserver(() => {})
    observer.observe(document.querySelector('#places'), { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-description', 'class'] })
    for (let i = 0; i < 10; i++) {
      document.querySelector('#close').click()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'm', code: 'KeyM', bubbles: true }))
    }
    const count = observer.takeRecords().length
    observer.disconnect()
    return count
  })
  assert.equal(writes, 0)
  assert.ok(await page.$eval('dialog', (d) => d.open))
  await search('Harfenist')
  assert.deepEqual(await counts(), [0, 2])
  const first = await surprise()
  assert.ok(['#musiker', '#augen'].includes(first))
  await search('Harfenist')
  assert.deepEqual(await counts(), [1, 2])
  assert.notEqual(await surprise(), first)
  await search('Harfenist')
  assert.deepEqual(await counts(), [2, 2])
  assert.ok(await page.$eval('#surprise', (b) => b.disabled))
  await search('nomatch123')
  assert.ok(await page.$eval('#discoveries', (el) => el.hidden))
  await search('')
  assert.deepEqual(await counts(), [3, total])
  const metro = new Set()
  for (let i = 0; i < 4; i++) {
    await click('#lower-areas [data-height="-18"]')
    assert.deepEqual(await counts(), [i, 4])
    metro.add(await surprise())
  }
  assert.equal(metro.size, 4)
  await click('#areas button:nth-child(4)')
  const garden = await counts()
  assert.ok(garden[1] > 2 && garden[0] === 0)
  await click('#links [data-index="8"]')
  await loose(page)
  await key('m')
  await click('#areas button:nth-child(4)')
  assert.deepEqual(await counts(), [1, garden[1]])
  assert.equal(await page.$eval('#links [data-index="8"]', (el) => el.ariaDescription), 'Entdeckt')
  await page.reload()
  await begin(page)
  await key('m')
  assert.deepEqual(await counts(), [8, total])
  for (const [lang, title] of [['de', 'Entdeckt'], ['en', 'Discovered'], ['es', 'Descubiertos'], ['ca', 'Descoberts']]) {
    await page.setViewport({ width: 320, height: 640 })
    await page.select('#lang', lang)
    assert.equal(await page.$eval('#discovered', (el) => el.textContent), title + ' · 8 / ' + total)
    assert.ok(await page.$eval('dialog', (d) => d.scrollWidth <= d.clientWidth))
    assert.ok(await page.$eval('#surprise', (el) => {
      const box = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
    }))
  }
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } })
  })
  await page.goto(base + '&lang=en#rundgang/licht/3')
  await begin(page)
  await key('n')
  await key('m')
  assert.deepEqual(await counts(), [2, total])
  assert.deepEqual(errors, [])
  console.log('Discovery progress:', total, 'views, filtered suggestions without repeats, reload, four languages and blocked storage OK')
} finally {
  await browser.close()
  await server.close()
}
