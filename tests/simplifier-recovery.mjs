import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
try {
  for (const failure of ['constructor', 'message']) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    await page.evaluateOnNewDocument((failure) => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
      window.attempts = window.retired = 0
      window.Worker = class extends Worker {
        constructor(url, options) {
          const simplify = options?.name === 'simplify'
          if (simplify) {
            window.attempts++
            if (failure === 'constructor') throw new Error('Thread limit')
          }
          super(url, options)
          this.simplify = simplify
        }
        postMessage(data, transfer) {
          if (!this.simplify) return super.postMessage(data, transfer)
          // As with an actual failed transfer, the sender no longer owns the buffers.
          structuredClone(data, { transfer })
          queueMicrotask(() => this.dispatchEvent(new MessageEvent('messageerror')))
        }
        terminate() {
          if (this.simplify) window.retired++
          super.terminate()
        }
      }
    }, failure)
    await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('aside.ready, #retry:not([hidden])', { timeout: 120000 })
    const result = await page.evaluate(() => ({
      ready: !!document.querySelector('aside.ready'),
      attempts: window.attempts,
      retired: window.retired,
      ms: Math.round(performance.now()),
    }))
    console.log(failure, result)
    assert.ok(result.ready)
    assert.ok(result.attempts >= 1 && result.attempts <= 2)
    assert.equal(result.retired, failure === 'constructor' ? 0 : 1)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
