import assert from 'node:assert/strict'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'

// Observe actual WebGL scene allocations. This measures pixel work, not GPU time.
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
try {
  for (const [width, height, deviceScaleFactor, hasTouch] of [[390, 844, 3, true], [1920, 1080, 1, false]]) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.setViewport({ width, height, deviceScaleFactor, hasTouch, isMobile: hasTouch })
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'deviceMemory', { value: 4 })
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
      const gl = WebGL2RenderingContext.prototype
      const uniform = gl.getUniformLocation
      window.probed = false
      gl.getUniformLocation = function (program, name) {
        if (name === 'rounds') window.probed = true
        return uniform.call(this, program, name)
      }
      const storage = gl.texStorage2D
      window.scenePixels = 0
      gl.texStorage2D = function (target, levels, format, w, h) {
        if (format === this.RG16F || format === this.RG8)
          window.scenePixels = Math.max(window.scenePixels, w * h)
        return storage.call(this, target, levels, format, w, h)
      }
    })
    await page.goto(server.resolvedUrls.local[0] + (hasTouch ? '?schnell=0' : '?qualitaet=leicht'))
    await page.waitForSelector('aside.ready', { timeout: 150000 })
    const result = await page.evaluate(() => {
      const canvas = document.querySelector('canvas')
      return { scene: window.scenePixels, display: canvas.width * canvas.height }
    })
    console.log({ width, ...result })
    assert.ok(result.scene > 0 && result.scene <= (hasTouch ? 1254000 : 1604000))
    assert.ok(result.display >= result.scene && result.display <= (hasTouch ? 1704000 : 2104000))
    assert.equal(await page.evaluate(() => window.probed), false)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
