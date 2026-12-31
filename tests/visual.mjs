import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

// Compare large colour fields, allowing for differing GPU precision, moving leaves and JPEG/WebP quantisation.
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  // On Mesa the browser protocol must outlive the scene readiness check.
  protocolTimeout: process.env.CI ? 420000 : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.setViewport({ width: 800, height: 500 })
  await page.goto(server.resolvedUrls.local[0] + '?lang=de&qualitaet=leicht#rundgang/licht/1')
  await begin(page, process.env.CI ? 240000 : 120000)
  await page.waitForSelector('html[data-complete]', { timeout: process.env.CI ? 360000 : 120000 })
  await page.addStyleTag({ content: 'body > :not(canvas) {visibility:hidden !important}' })
  for (const [walk, stop] of [
    ['licht', 1],
    ['stadt', 2],
    ['skulptur', 3],
    ['krypta', 1],
  ]) {
    await page.evaluate((hash) => (location.hash = hash), '#rundgang/' + walk + '/' + stop)
    await page.evaluate(async () => {
      for (let n = 0; n < 36; n++) await new Promise(requestAnimationFrame)
    })
    const file = walk + '-' + stop
    const shot = await page.screenshot({ encoding: 'base64' })
    const difference = await page.evaluate(
      async (name, actual) => {
        const sample = async (src) => {
          const img = new Image()
          img.src = src
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = 32
          canvas.height = 20
          const context = canvas.getContext('2d')
          context.imageSmoothingQuality = 'high'
          context.drawImage(img, 0, 0, 32, 20)
          return context.getImageData(0, 0, 32, 20).data
        }
        const a = await sample('data:image/png;base64,' + actual)
        const b = await sample('./gallery/' + name + '.webp')
        return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0) / (32 * 20 * 3)
      },
      file,
      shot,
    )
    console.log(file, difference)
    assert.ok(difference < 23, file + ' differs from reference, mean RGB error ' + difference)
  }
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
