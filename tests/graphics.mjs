import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'
import { strict as assert } from 'node:assert'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  for (const tier of (process.env.TIERS || 'leicht mittel hoch ultra').split(' ')) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 400))
    })
    await freeMouse(page)
    await page.setViewport({ width: 900, height: 560 })
    await page.goto(server.resolvedUrls.local[0] + '?lang=de&qualitaet=' + tier + '#ort/8')
    await begin(page)
    assert.equal(await page.$eval('#tier', (el) => el.value), tier)
    await page.waitForSelector('html[data-complete]', { timeout: 120000 })
    await page.addStyleTag({ content: 'body > :not(canvas) {visibility:hidden !important}' })
    for (const [hash, title] of Object.entries({
      'ort/8': 'Geburtsfassade',
      harfe: 'Harfe',
      'ort/1': 'Säulenwald',
      'ort/3': 'Vierung',
      'ort/9': 'Plaça de Gaudí',
      'ort/12': 'Eixample',
    })) {
      await page.evaluate((h) => (location.hash = h), hash)
      await page.waitForFunction((name) => document.querySelector('h1').textContent === name, {}, title)
      const [error, median] = await page.evaluate(async () => {
        const frames = []
        for (let i = 0; i < 24; i++) frames.push(await new Promise(requestAnimationFrame))
        const times = frames
          .slice(8)
          .map((t, i) => t - frames[i + 7])
          .sort((a, b) => a - b)
        const gl = document.querySelector('body > canvas').getContext('webgl2')
        return [gl.isContextLost() ? gl.CONTEXT_LOST_WEBGL : gl.getError(), times[8]]
      })
      assert.equal(error, 0)
      assert.deepEqual(errors, [])
      const path = join(
        tmpdir(),
        [process.env.LABEL || 'phase3', tier, hash.replace('/', '-')].join('-') + '.jpg',
      )
      await page.screenshot({ path, quality: 92 })
      console.log(path, Math.round(median), 'ms')
    }
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
