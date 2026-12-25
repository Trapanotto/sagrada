import { begin, freeMouse } from './mouse.mjs'
// Sits down at the organ and plays it with keys, pointer and score.
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await puppeteer.launch({
  headless: true,
  executablePath: [
    process.env.BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
  ].find((p) => p && existsSync(p)),
})
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewport({ width: 1280, height: 720 })
  // Listen to what the instrument sends to the loudspeaker.
  await page.evaluateOnNewDocument(() => {
    const { connect } = AudioWorkletNode.prototype
    AudioWorkletNode.prototype.connect = function (...to) {
      const ear = this.context.createAnalyser()
      connect.call(this, ear)
      window.loud = () => {
        const wave = new Float32Array(ear.fftSize)
        ear.getFloatTimeDomainData(wave)
        return Math.max(...wave.map(Math.abs))
      }
      return connect.apply(this, to)
    }
  })
  const down = () => page.$$eval('#organ .down', (all) => all.map((b) => Number(b.dataset.note)))
  const hint = () => page.$eval('#passage', (b) => (b.hidden ? '' : b.textContent))
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht#orgel', { timeout: 90000 })
  await begin(page)
  await page.waitForSelector('#organ:not([hidden])', { timeout: 120000 })

  for (const k of ['a', 'd', 'g']) await page.keyboard.down(k)
  await page.waitForFunction(() => window.loud?.() > 0.01, { timeout: 20000, polling: 100 })
  assert.deepEqual(await down(), [48, 52, 55])
  for (const k of ['a', 'd', 'g']) await page.keyboard.up(k)
  assert.deepEqual(await down(), [])

  // A key on the console itself, then a slide to its neighbours.
  const { width } = page.viewport()
  await page.mouse.move(width / 2, 460)
  await page.mouse.down()
  const [first] = await down()
  await page.mouse.move(width / 2 - 60, 460, { steps: 8 })
  const [second] = await down()
  await page.mouse.up()
  assert.ok(second >= 48 && second < first, first + ' ' + second)
  assert.deepEqual(await down(), [])

  // Keys never stay down when the window loses the focus.
  await page.keyboard.down('h')
  await page.evaluate(() => dispatchEvent(new Event('blur')))
  assert.deepEqual(await down(), [])
  await page.keyboard.up('h')

  // Remember a registration of one's own and call it up again.
  await page.keyboard.press('r')
  const click = (label) => page.$$eval('#organ .stops button', (all, label) => all.find((b) => b.textContent === label).click(), label)
  const chosen = () => page.$$eval('#organ .stops > div:nth-child(-n+4) [aria-pressed=true]', (all) => all.map((b) => b.textContent).join())
  await click('Trompete 8′')
  const mine = await chosen()
  assert.match(mine, /Trompete/)
  await click('Merken')
  await click('2')
  await click('Trompete 8′')
  assert.notEqual(await chosen(), mine)
  await click('2')
  assert.equal(await chosen(), mine)
  await page.keyboard.press('r')

  await page.keyboard.press('p')
  await page.waitForFunction(() => /0:0[3-9]/.test(document.querySelector('#organ .piece small').textContent), { timeout: 20000, polling: 100 })
  assert.equal(await page.$eval('#organ select', (s) => s.value), 'auto')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.querySelector('#passage').textContent.includes('Orgel spielen'), { polling: 100 })
  await page.keyboard.down('d')
  await page.waitForFunction(() => document.querySelector('#passage').textContent.includes('Stopp'), { timeout: 20000, polling: 100 })
  await page.keyboard.up('d')
  await page.keyboard.press('e')
  await pause(300)
  assert.equal(await hint(), '')

  // The toccata greets whoever comes in. Stopped once, it stays silent.
  const go = async (hash) => {
    await page.evaluate((h) => (location.hash = h), hash)
    await pause(1200)
  }
  await go('#karte/64/-60')
  await go('#karte/0/-40')
  assert.equal(await hint(), '')
  await page.goto('about:blank')
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht', { timeout: 90000 })
  await begin(page)
  await pause(1200)
  assert.equal(await hint(), '')
  await go('#karte/0/-40')
  await page.waitForFunction(() => /Toccata.*Stopp/.test(document.querySelector('#passage').textContent), { timeout: 20000, polling: 100 })
  await page.waitForFunction(() => window.loud?.() > 0.001, { timeout: 20000, polling: 100 })
  assert.deepEqual(errors, [])
  console.log('Organ: greeting, chord, slide, blur, score, walking away and stop OK')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
