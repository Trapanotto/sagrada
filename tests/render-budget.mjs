import assert from 'node:assert/strict'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
try {
  for (const tier of (process.env.TIERS || 'base leicht ultra').split(' ')) {
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    await freeMouse(page)
    await page.setViewport({ width: 640, height: 400 })
    await page.evaluateOnNewDocument((compact) => {
      Object.defineProperty(navigator, 'deviceMemory', { value: 2 })
      if (!compact) localStorage.setItem('bild', 'fluid')
      const gl = WebGL2RenderingContext.prototype
      const viewport = gl.viewport,
        create = gl.createFramebuffer
      window.probe = { counts: 0, sizes: [], clock: 0, air: [], glow: [], mirror: [], shade: [], bounce: [] }
      const names = new WeakMap(),
        programs = new WeakSet(),
        shadows = new WeakSet()
      const lookup = gl.getUniformLocation,
        pair = gl.uniform2f,
        use = gl.useProgram,
        flag = gl.uniform1i
      let current = 0
      gl.getUniformLocation = function (program, name) {
        const result = lookup.call(this, program, name)
        if (result) names.set(result, name)
        if (name === 'extent') shadows.add(program)
        if (name === 'airSize') programs.add(program)
        return result
      }
      const scalar = gl.uniform1f
      gl.uniform1f = function (location, value) {
        if (names.get(location) === 'bounceGain') window.probe.bounce.push(value)
        return scalar.call(this, location, value)
      }
      gl.uniform2f = function (location, x, y) {
        const name = names.get(location)
        if (name === 'airSize') window.probe.air.push(x)
        if (name === 'glowSize') window.probe.glow.push(x)

        return pair.call(this, location, x, y)
      }
      gl.uniform1i = function (location, value) {
        if (names.get(location) === 'reflected' && value === 1) window.probe.mirror.push(current)
        return flag.call(this, location, value)
      }
      gl.useProgram = function (program) {
        if (shadows.has(program)) window.probe.shade.push(current)
        if (programs.has(program)) window.probe.sizes.push(current)
        return use.call(this, program)
      }
      gl.createFramebuffer = function () {
        window.probe.counts++
        return create.call(this)
      }
      gl.viewport = function (x, y, w, h) {
        const probe = window.probe
        current = w
        if (compact) probe.sizes.push(w)
        return viewport.call(this, x, y, w, h)
      }
      // Advance the application's frame clock under controlled pressure.
      // The GL calls themselves run normally.
      const raf = window.requestAnimationFrame.bind(window)
      let previous = -1,
        shift = 0
      window.requestAnimationFrame = (callback) =>
        raf((t) => {
          if (t !== previous) {
            shift += window.probe.clock
            previous = t
          }
          callback(t + shift)
        })
    }, tier === 'base')
    const base = tier === 'base'
    await page.goto(server.resolvedUrls.local[0] + '?lang=de' + (base ? '&messung=1' : '&qualitaet=' + tier + '#ort/1'))
    if (base) await page.waitForSelector('#quick-walk[data-room=plaza]')
    else {
      await begin(page)
      await page.waitForSelector('html[data-complete]', { timeout: 150000 })
    }
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 1400)))
    if (!base)
      await page.waitForFunction(
        (goal) => window.probe.sizes.at(-1) === goal,
        { timeout: 60000 },
        tier === 'ultra' ? 800 : 640,
      )
    const before = await page.evaluate(() => {
      const p = window.probe
      p.clock = 40
      p.sizes = []
      p.shade = []
      p.mirror = []
      p.air = []
      p.glow = []
      return p.counts
    })
    await page.keyboard.down('w')
    await page
      .waitForFunction(() => new Set(window.probe.sizes.filter((w) => w > 310 && w < 640)).size >= 5, {
        timeout: 45000,
      })
      .catch(async (error) => {
        console.log(
          tier,
          errors,
          await page.evaluate(() => ({ widths: [...new Set(window.probe.sizes)], frames: window.probe.sizes.length })),
        )
        throw error
      })
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + tier + '-moving.jpg' })
    const moving = await page.evaluate(() => {
      window.probe.clock = 0
      return { widths: window.probe.sizes.splice(0), shade: window.probe.shade.splice(0) }
    })
    await page.keyboard.up('w')
    await page.waitForFunction(
      (goal) => window.probe.sizes.includes(goal),
      { timeout: 40000 },
      tier === 'ultra' ? 800 : 640,
    )
    await new Promise((r) => setTimeout(r, 1100))
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + tier + '-still.jpg' })
    const after = await page.evaluate(() => {
      const canvas = document.querySelector('body>canvas'),
        gl = canvas.getContext('webgl2')
      return {
        width: canvas.width,
        transform: canvas.style.transform,
        created: window.probe.counts,
        gl: gl.getError(),
        sizes: window.probe.sizes,
        shade: window.probe.shade,
        bounce: window.probe.bounce,
        air: new Set(window.probe.air).size,
        glow: new Set(window.probe.glow).size,
        mirror: new Set(window.probe.mirror).size,
      }
    })
    const widths = [...new Set(moving.widths.filter((w) => w > 310 && w < 640))]
    console.log(tier, {
      widths: widths.slice(0, 14),
      air: after.air,
      glow: after.glow,
      mirror: after.mirror,
      peak: Math.max(...after.sizes),
      allocations: after.created - before,
      errors,
    })
    if (!base) assert.ok(after.air >= 5 && after.glow >= 5 && after.mirror >= 5)
    if (tier === 'leicht') {
      assert.ok(moving.shade.some((w, i) => w === Math.ceil(moving.widths[i] / 2)))
      assert.ok(after.shade.includes(640), 'Full shadow detail at rest')
    }
    if (tier === 'ultra') {
      assert.ok(after.bounce.includes(1) && after.bounce.some(value => value < 1))
      assert.ok(after.shade.includes(800))
    } else assert.equal(after.bounce.length, 0)
    assert.equal(after.width, 640)
    assert.equal(after.transform, '')
    assert.equal(after.gl, 0)
    assert.equal(after.created, before)
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
