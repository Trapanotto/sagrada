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
  page.on('pageerror', error => errors.push(error.message))
  await freeMouse(page)
  await page.evaluateOnNewDocument(() => {
    window.calls = []
    window.cancels = 0
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class {
      constructor(text) { this.text = text }
    } })
    Object.defineProperty(window, 'speechSynthesis', { value: location.search.includes('unsupported') ? undefined : {
      getVoices: () => ['de', 'es', 'ca', 'en'].flatMap(lang => [false, true].map(localService => ({ lang: lang + '-XX', localService }))),
      speak(utterance) { window.calls.push(utterance); utterance.onstart() },
      cancel() {
        window.cancels++
        const last = window.calls.at(-1)
        setTimeout(() => last.onerror(), 0)
      },
    } })
  })
  const base = server.resolvedUrls.local[0] + '?qualitaet=leicht&lang=de'
  const key = k => page.keyboard.press(k)
  const pressed = () => page.$eval('#narrate', b => b.ariaPressed)
  const count = () => page.evaluate(() => window.calls.length)
  const check = async lang => {
    const [text, expected, language, voice] = await page.evaluate(() => {
      const last = window.calls.at(-1)
      const label = document.querySelector('#steps [aria-current=true]').title
      return [last.text, label + '. ' + document.querySelector('#observation p').textContent, last.lang, last.voice]
    })
    assert.equal(text, expected)
    assert.equal(language, lang)
    assert.ok(voice.localService && voice.lang.startsWith(lang))
    assert.equal(await pressed(), 'true')
  }
  await page.goto(base + '#rundgang/licht/1')
  await begin(page)
  assert.equal(await count(), 0)
  await page.click('#narrate')
  await check('de')
  await key('r')
  assert.equal(await count(), 1)
  await key('n')
  assert.equal(await page.evaluate(() => window.cancels), 1)
  await check('de')
  await key('u')
  assert.equal(await pressed(), 'false')
  await key('p')
  assert.equal(await count(), 2)
  await key('u')
  for (const lang of ['en', 'es', 'ca']) {
    await page.select('#lang', lang)
    await check(lang)
  }
  await page.evaluate(() => window.calls.at(-1).onend())
  const cancels = await page.evaluate(() => window.cancels)
  await key('n')
  assert.equal(await page.evaluate(() => window.cancels), cancels)
  await check('ca')
  await key('g')
  assert.equal(await pressed(), 'false')
  await key('Escape')
  await key('u')
  await page.evaluate(() => window.calls.at(-1).onerror())
  assert.equal(await pressed(), 'false')
  assert.ok(await page.$eval('#landing-hint', el => !el.hidden && el.textContent.includes('Veu')))
  await key('u')
  const playing = () => page.$eval('#auto-tour', b => b.ariaPressed === 'true')
  const hash = () => page.evaluate(() => location.hash)
  assert.equal(await playing(), false)
  await page.click('#steps button:nth-child(4)')
  await page.focus('#auto-tour')
  await key('Enter')
  assert.ok(await playing())
  const started = Date.now()
  await page.waitForFunction(() => document.querySelector('#auto-tour circle').style.strokeDashoffset === '15')
  assert.ok(Date.now() - started >= 14800)
  assert.equal(await hash(), '#rundgang/licht/4', 'Wait for narration to end')
  await page.evaluate(() => window.calls.at(-1).onend())
  await page.waitForFunction(() => location.hash.endsWith('/5'), { timeout: 4000 })
  assert.equal(await playing(), false)
  assert.equal(await page.evaluate(() => document.activeElement.id), 'auto-tour')
  await check('ca')
  console.log('Playback reached final stop after', Date.now() - started, 'ms including narration')
  await key('Space')
  await page.waitForFunction(() => location.hash.endsWith('/1'), {timeout: 2000})
  assert.equal(await hash(), '#rundgang/licht/1')
  assert.ok(await playing())
  await key('u')
  assert.ok(await playing())
  await page.click('#auto-tour')
  assert.equal(await playing(), false)
  await page.click('#auto-tour')
  await key('n')
  assert.equal(await playing(), false)
  assert.equal(await hash(), '#rundgang/licht/2')
  await page.click('#auto-tour')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  assert.equal(await playing(), false)
  await page.click('#leave')
  assert.ok(await page.$eval('#auto-tour', b => b.hidden))
  assert.equal(await pressed(), 'false')
  assert.ok(await page.$eval('#narrate', b => b.hidden))
  await page.goto(base + '&unsupported#rundgang/licht/1')
  await begin(page)
  assert.ok(await page.$eval('#narrate', b => b.hidden))
  await key('u')
  await key('n')
  assert.equal(await count(), 0)
  assert.equal(new URL(page.url()).hash, '#rundgang/licht/2')
  assert.deepEqual(errors, [])
  console.log('Narration with simulated voices: four languages, opt-in, navigation, cancellation, errors and unsupported browser OK')
} finally {
  await browser.close()
  await server.close()
}
