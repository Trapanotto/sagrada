import { executablePath } from './browser.mjs'
import { begin, freeMouse, loose } from './mouse.mjs'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const browser = await puppeteer.launch({ executablePath, headless: true })
try {
  const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
  try {
    const page = await browser.newPage()
    await freeMouse(page)
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    // Count work submitted across every render pass, including reflectors. No app instrumentation.
    await page.evaluateOnNewDocument(() => {
      addEventListener('DOMContentLoaded', () => {
        const curtain = document.querySelector('aside')
        const observer = new MutationObserver(() => {
          if (curtain.classList.contains('ready')) {
            window.readyMs = Math.round(performance.now())
            observer.disconnect()
          }
        })
        observer.observe(curtain, { attributes: true, attributeFilter: ['class'] })
      })
      const proto = WebGL2RenderingContext.prototype
      window.work = { draws: 0, triangles: 0 }
      for (const key of ['drawArrays', 'drawElements', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const original = proto[key]
        proto[key] = function (...args) {
          if (this.canvas === document.querySelector('canvas')) {
            window.work.draws++
            const count = args[key.includes('Elements') ? 1 : 2]
            if (args[0] === this.TRIANGLES)
              window.work.triangles += (count * (key.endsWith('Instanced') ? args.at(-1) : 1)) / 3
          }
          return original.apply(this, args)
        }
      }
    })
    await page.goto(server.resolvedUrls.local[0] + '?schnell=0')
    await begin(page)
    await page.waitForSelector('html[data-complete]', { timeout: 60000 })
    const adapter = await page.evaluate(() => {
      const gl = document.querySelector('canvas').getContext('webgl2')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        readyMs: window.readyMs,
        tier: document.querySelector('#tier').selectedOptions[0].text,
      }
    })
    assert.ok(adapter.readyMs > 0)
    console.log(adapter)
    for (const [title, button, study] of [
      ['Langhaus', '#links button[data-index="0"]'],
      ['Portal', '#street'],
      ['Geburtsgruppe', '#group'],
      ['Gesichter', '#closeup'],
      ['Flucht', '#hope'],
      ['Begegnung', '#faith'],
      ['Passionsportal', '#passion', 'Passionsportal'],
      ['Glorienfassade', '#gloria', 'Baustelle der Glorie'],
      ['Garten', '#garten', 'Am Teich'],
    ]) {
      if (title === 'Langhaus') {
        await page.click('#clock')
        await page.click('#sun button[data-hour="16.5"]')
        await page.keyboard.press('Escape')
        await page.click('#menu')
        await page.click('#areas button:nth-child(1)')
      }
      if (button === '#street') {
        await page.click('#menu')
        await page.click('#areas button:nth-child(2)')
        await page.click('#links button[data-index="7"]')
        await loose(page)
      }
      if (button === '#group') await page.click('#reliefs')
      if (study) {
        await page.goto(server.resolvedUrls.local[0] + button)
        await page.waitForFunction((name) => document.querySelector('h1').textContent === name, {}, study)
      } else if (button !== '#street') await page.click(button)
      if (title === 'Langhaus') await loose(page)
      const result = await page.evaluate(async () => {
        const canvas = document.querySelector('canvas')
        const gl = canvas.getContext('webgl2')
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const input = (type, x, dx = 0) =>
          canvas.dispatchEvent(
            new PointerEvent(type, {
              pointerId: 1,
              clientX: x,
              clientY: 430,
              movementX: dx,
              buttons: 1,
              bubbles: true,
            }),
          )
        const times = []
        await frame()
        await frame()
        // Simulate drag deltas in a fixed arc, one step for every displayed frame.
        const old = canvas.setPointerCapture
        canvas.setPointerCapture = () => {}
        try {
          input('pointerdown', 900)
          const pixels = new Uint8Array(4)
          let x = 900
          for (let j = -12; j < 48; j++) {
            const dest = 900 + Math.round(63 * Math.sin(((j + 1) * Math.PI) / 24))
            window.work.draws = window.work.triangles = 0
            const start = performance.now()
            input('pointermove', dest, dest - x)
            x = dest
            await frame()
            // A one-pixel readback fences queued work, so the duration includes vsync and readback.
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
            if (j >= 0) times.push({ ms: performance.now() - start, ...window.work })
          }
        } finally {
          input('lostpointercapture', 900)
          canvas.setPointerCapture = old
        }
        // Under load the app deliberately draws every second picture. Judge only those it drew.
        const drawn = times.filter((t) => t.draws)
        const percentile = (key, p) =>
          drawn.map((t) => t[key]).sort((a, b) => a - b)[Math.ceil(drawn.length * p) - 1]
        return {
          drawn: drawn.length,
          ms50: +percentile('ms', 0.5).toFixed(1),
          ms95: +percentile('ms', 0.95).toFixed(1),
          draws: percentile('draws', 0.5),
          triangles: Math.round(percentile('triangles', 0.5)),
          jsHeapMiB: Math.round(performance.memory.usedJSHeapSize / 1048576),
        }
      })
      assert.ok(result.drawn >= 20, title + ': ' + result.drawn + ' of 48 pictures drawn')
      console.log(title, result)
    }
    await page.goto(server.resolvedUrls.local[0] + '#platz')
    await page.waitForSelector('#arrival:not([hidden])')
    // Sample delivered frames in an uninterrupted walk, without readbacks or screenshots.
    const path = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame)
      const arrival = document.querySelector('#arrival')
      for (let i = 0; i < 10; i++) await frame()
      const start = await frame()
      let last = start
      let callbacks = 0
      document.querySelector('#enter').click()
      const times = []
      while (!arrival.hidden) {
        window.work.draws = 0
        const time = await frame()
        callbacks++
        if (time - start > 90000) throw Error('Arrival timed out')
        // The renderer may deliberately skip every other animation callback.
        // Attribute the whole interval to the next frame that actually drew.
        if (!window.work.draws) continue
        times.push(time - last)
        last = time
      }
      if (!times.length) throw Error('No frames drawn on arrival')
      times.sort((a, b) => a - b)
      return {
        destination: document.querySelector('h1').textContent,
        seconds: +((last - start) / 1000).toFixed(2),
        callbacks,
        frames: times.length,
        skipped: callbacks - times.length,
        fps: +((1000 * times.length) / (last - start)).toFixed(1),
        ms95: +times[Math.ceil(0.95 * times.length) - 1].toFixed(1),
        over50: times.filter((t) => t > 50).length,
      }
    })
    assert.equal(path.destination, 'Vierung')
    console.log('Gang', path)
    assert.deepEqual(errors, [])
  } finally {
    server.httpServer.close()
  }
} finally {
  await browser.close()
}
