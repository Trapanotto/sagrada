// End-to-end check of the built visit: start, walk, look, tap, places, light, quality, offline.
// URL=https://… checks a published copy instead. SOFTWARE=1 is for machines without a GPU.
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { browserPath } from '../bake/browser.mjs'

const software = !!process.env.SOFTWARE
let server, url = process.env.URL
if (!url) {
  const { preview } = await import('vite')
  server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' })
  url = `http://127.0.0.1:${server.httpServer.address().port}/`
}
const browser = await puppeteer.launch({
  executablePath: browserPath, protocolTimeout: 180000,
  args: software ? ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--use-angle=metal', '--ignore-gpu-blocklist'],
})
const problems = []
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
// Waits for an effect instead of a fixed time. Without a GPU a picture can take seconds.
async function until(page, holds, message) {
  const end = performance.now() + (software ? 90000 : 6000)
  for (;;) {
    const now = await state(page)
    if (holds(now)) return now
    if (performance.now() > end) assert.fail(message + ' ' + JSON.stringify(now))
    await wait(50)
  }
}
async function open(size, search = '', setup) {
  const context = await browser.createBrowserContext(), page = await context.newPage()
  page.on('pageerror', (e) => problems.push('page: ' + e.message))
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type()) && !/GPU stall|ReadPixels|software WebGL|swiftshader/i.test(m.text())) problems.push(m.type() + ': ' + m.text().slice(0, 600)) })
  page.on('response', (r) => { if (r.status() >= 400) problems.push(r.status() + ' ' + r.url()) })
  await page.setViewport({ deviceScaleFactor: 1, ...size })
  await setup?.(page)
  await page.goto(url + search, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction('window.sagrada', { timeout: 90000 })
  return { page, context }
}
const state = (page) => page.evaluate(() => ({ ...window.sagrada.state(), eye: [...window.sagrada.eye], yaw: window.sagrada.input.yaw }))
const moved = (a, b) => Math.hypot(a.eye[0] - b.eye[0], a.eye[2] - b.eye[2])
const step = async (name, run) => { const t = performance.now(); await run(); console.log('✓', name, Math.round(performance.now() - t) + ' ms') }
try {
  await step('desktop: start, keys, mouse, click to walk', async () => {
    const { page, context } = await open({ width: 1000, height: 640 }, '?lang=de' + (software ? '&q=light' : ''))
    const a = await state(page)
    assert.ok(a.triangles > 5000, 'nothing drawn')
    if (software) console.log('five pictures take', await page.evaluate(async () => { const t = performance.now(); for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame); return Math.round(performance.now() - t) }), 'ms')
    await page.keyboard.down('w'); await until(page, (s) => moved(a, s) > 0.5, 'W does not walk'); await page.keyboard.up('w')
    const b = await state(page)
    await page.mouse.move(500, 300); await page.mouse.down(); await page.mouse.move(640, 320, { steps: 6 }); await page.mouse.up()
    const c = await until(page, (s) => Math.abs(s.yaw - b.yaw) > 0.1, 'dragging does not turn')
    await page.mouse.click(500, 560); 
    await until(page, (s) => s.path > 0, 'a click finds no way')
    const d = await state(page)
    await until(page, (s) => moved(d, s) > 0.3, 'a click does not walk')
    await context.close()
  })
  await step('phone: stick, look, tap, panels, places, light', async () => {
    const { page, context } = await open({ width: 390, height: 780, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, '?lang=en' + (software ? '&q=light' : ''))
    const a = await state(page)
    const finger = await page.touchscreen.touchStart(90, 600)
    await finger.move(92, 560); await finger.move(94, 545); 
    await until(page, (s) => moved(a, s) > 0.4, 'the stick does not walk')
    assert.equal(await page.$eval('#stick', (e) => e.hidden), false)
    await finger.end()
    const b = await state(page)
    const other = await page.touchscreen.touchStart(300, 400); await other.move(270, 402); await other.move(220, 405); await other.end()
    await until(page, (s) => Math.abs(s.yaw - b.yaw) > 0.1, 'a finger does not turn')
    await page.tap('#open-places')
    const boxes = await page.$$eval('#places button', (e) => e.map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom, r.height] }))
    assert.equal(boxes.length, 14)
    assert.ok(boxes.every(([l, r, t, b, h]) => l >= 0 && r <= 390 && t >= 0 && b <= 780 && h >= 40), 'panel leaves the screen ' + JSON.stringify(boxes))
    await (await page.$$('#places button'))[1].tap()
    await page.waitForFunction(() => Math.abs(window.sagrada.eye[0]) < 5 && !document.querySelector('#veil').classList.contains('on'), { timeout: 90000 })
    assert.equal(await page.evaluate(() => location.hash), '#langhaus')
    await page.tap('#open-light')
    await page.$eval('#hour', (e) => { e.value = 21; e.dispatchEvent(new Event('input')) })
    await until(page, (s) => s.hour === 21, 'the hour does not change')
    assert.match(await page.$eval('output', (e) => e.textContent), /^21:0/)
    await page.keyboard.press('Escape')
    assert.equal(await page.$eval('#light', (e) => e.hidden), true)
    await context.close()
  })
  await step('all places draw in every tier without errors', async () => {
    for (const tier of software ? ['light'] : ['light', 'medium', 'high', 'ultra']) {
      const { page, context } = await open({ width: 640, height: 400 }, '?q=' + tier)
      const report = await page.evaluate(async () => {
        const s = window.sagrada, out = [], gl = s.renderer.gl
        for (const p of s.places) {
          s.go(p.eye, p.at, p.hour)
          for (let i = 0; i < 40; i++) { await new Promise(requestAnimationFrame); if (i > 3 && !s.world.busy) break }
          out.push([p.id, s.renderer.triangles, gl.getError()])
        }
        return out
      })
      for (const [id, triangles, error] of report) { assert.ok(triangles > 4000, `${tier} ${id}: ${triangles} triangles`); assert.equal(error, 0, `${tier} ${id}: GL error ${error}`) }
      await context.close()
    }
  })
  await step('second visit works offline', async () => {
    const { page, context } = await open({ width: 640, height: 400 }, '?q=light')
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload(); await page.waitForFunction('window.sagrada', { timeout: 90000 }); await wait(1500)
    // The worker has its own connection. Closing the server is the only honest test; elsewhere cut both.
    if (server) {
      server.httpServer.close()
      server.httpServer.closeAllConnections()
    } else {
      await page.setOfflineMode(true)
      const target = await browser.waitForTarget((t) => t.type() === 'service_worker' && t.url().startsWith(url))
      const session = await target.createCDPSession()
      await session.send('Network.enable')
      await session.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
    }
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.waitForFunction('window.sagrada', { timeout: 90000 })
    assert.ok((await state(page)).triangles > 3000)
    problems.splice(0, problems.length, ...problems.filter((p) => !/ERR_INTERNET_DISCONNECTED|ERR_CONNECTION_REFUSED|Failed to load resource|service ?worker/i.test(p)))
    await context.close()
  })
  assert.deepEqual(problems, [])
  console.log('all fine')
} catch (e) { console.error(e, problems); process.exitCode = 1 } finally {
  await browser.close()
  server?.httpServer.close()
  setTimeout(() => process.exit(), 200)
}
