import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await freeMouse(page)
  const viewport = (width, height) => page.setViewport({ width, height, hasTouch: true })
  await viewport(640, 320)
  await page.goto(server.resolvedUrls.local[0] + '?lang=en&qualitaet=leicht')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.click('#start')
  await page.focus('#clock')
  await page.keyboard.press('Enter')
  const focus = () => page.evaluate(() => document.activeElement.id)
  assert.equal(await focus(), 'hour')
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.$eval('#hour', (el) => el.getAttribute('aria-valuetext')), '07:45')
  await page.keyboard.press('Escape')
  assert.equal(await focus(), 'clock')
  await page.keyboard.press('Enter')
  await page.click('#sun [data-season="winter"]')
  for (const [width, height] of [[640, 320], [320, 640], [390, 844], [1120, 720]]) {
    await viewport(width, height)
    for (const lang of ['en', 'de', 'es', 'ca']) {
      await page.select('#lang', lang)
      const blocked = await page.evaluate(() => {
        const sun = document.querySelector('#sun')
        const problems = []
        if (sun.scrollWidth > sun.clientWidth) problems.push('horizontal overflow')
        for (const el of [...sun.querySelectorAll('button,input'), document.querySelector('#clock')]) {
          const r = el.getBoundingClientRect()
          if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))
            problems.push(el.id || el.textContent)
        }
        return problems
      })
      assert.deepEqual(blocked, [], lang + ' ' + width + '×' + height + ': ' + blocked.join(', '))
    }
  }
  await page.select('#lang', 'de')
  const details = '#facade-light'
  const profile = details + ' button'
  const readings = () => page.$$eval(profile + ' b', els => els.map(el => el.textContent))
  assert.equal(await page.$(profile), null)
  await page.click(details + ' summary')
  await page.waitForSelector(profile, { visible: true })
  assert.deepEqual(await readings(), ['08:00', '08:45', '16:15', '16:45'])
  await page.focus(profile + ':last-child')
  await page.keyboard.press('Enter')
  assert.equal(await page.$eval('time', el => el.textContent), '16:45')
  const address = page.url()
  await page.click('#sun [data-season="sommer"]')
  assert.deepEqual(await readings(), ['07:00', '08:45', '16:15', '19:30'])
  await page.tap(profile + ':last-child')
  assert.equal(await page.$eval('time', el => el.textContent), '19:30')
  assert.equal(page.url(), address)
  const names = new Set()
  for (const [w, h, lang] of [[1120,720,'de'],[640,320,'es'],[320,640,'ca'],[390,844,'en']]) {
    await viewport(w, h)
    await page.select('#lang', lang)
    names.add(await page.$eval(details + ' summary', el => el.textContent))
    await page.$eval(details, el => el.scrollIntoView({block:'nearest'}))
    assert.ok(await page.$eval('#sun', el => el.scrollWidth <= el.clientWidth), lang)
    assert.ok(await page.$$eval('#facade-light canvas', strips => strips.length === 4 && strips.every(c => {
      const ctx = c.getContext('2d')
      return ctx.getImageData(505, 10, 1, 1).data[0] === 255 && ctx.getImageData(645, 10, 1, 1).data[0] === 20
    })))
    assert.ok(await page.$$eval('#facade-light button', buttons => buttons.every(b => {
      const rect = b.getBoundingClientRect()
      return b.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
    })), lang)
  }
  assert.equal(names.size, 4)
  await viewport(1120,720)
  await page.select('#lang', 'de')
  await page.click(details + ' summary')
  await page.click('#sun [data-season="winter"]')
  const chart = await page.$eval('#solar-arc', el => {
    const box = el.getBoundingClientRect()
    return { left: box.left, y: box.top + box.height / 2, width: box.width }
  })
  const x = hour => chart.left + chart.width * (16 + 38 * (hour - 7)) / 640
  const read = () => page.$$eval('#solar-info span', labels => labels.map(el => el.textContent))
  await page.touchscreen.tap(x(12.5), chart.y)
  assert.equal(await page.$eval('time', el => el.textContent), '12:30')
  assert.equal((await read())[0], 'Sonnenhöhe 25°')
  assert.equal((await read())[1], 'Untergang 17:00')
  await page.click('#sun [data-season="sommer"]')
  assert.equal((await read())[0], 'Sonnenhöhe 72°')
  assert.match((await read())[1], /^Untergang 20:/)
  await page.mouse.move(x(12.5), chart.y)
  await page.mouse.down()
  await page.mouse.move(x(21), chart.y, { steps: 4 })
  await page.mouse.up()
  assert.equal(await page.$eval('time', el => el.textContent), '21:00')
  assert.equal((await read())[0], 'Sonne unter dem Horizont')
  await page.click('#sun [data-season="rundgang"]')
  assert.equal((await read())[1], '')
  await page.click('#sun [data-hour="7.5"]')
  // A light update should not cause dozens of identical screen-reader announcements.
  const stats = await page.evaluate(async () => {
    const time = document.querySelector('#clock time')
    const minutes = new Set()
    let writes = 0
    const observer = new MutationObserver((changes) => {
      writes += changes.length
      minutes.add(time.textContent)
    })
    observer.observe(time, { childList: true })
    observer.observe(document.querySelector('#sun'), { attributes: true, subtree: true })
    document.querySelector('#lapse').click()
    await new Promise((r) => setTimeout(r, 1500))
    observer.disconnect()
    return { writes, minutes: minutes.size }
  })
  assert.ok(stats.minutes > 1 && stats.writes <= stats.minutes * 2 + 2, JSON.stringify(stats))
  await page.click('[data-hour="12"]')
  assert.equal(await page.$eval('#lapse', (el) => el.ariaPressed), 'false')
  assert.equal(await page.$eval('time', (el) => el.textContent), '12:00')
  // Start directly after choosing a late hour, before night shaders are ready.
  await page.evaluate(() => {
    const slider = document.querySelector('#hour')
    slider.valueAsNumber = 22.5
    slider.dispatchEvent(new Event('input'))
    document.querySelector('#lapse').click()
  })
  await page.waitForFunction(() => document.querySelector('#lapse').ariaPressed === 'false', { timeout: 30000 })
  assert.equal(await page.$eval('time', (el) => el.textContent), '23:00')
  assert.equal(await page.$eval('#hour', (el) => el.valueAsNumber), 23)
  // A cold light-tier visit does not preload the night programs. In winter
  // the morning preset already needs them, well before the default dusk.
  await page.evaluateOnNewDocument(() => {
    const gl = WebGL2RenderingContext.prototype
    const lookup = gl.getUniformLocation
    const write = gl.uniform2f
    const hours = new WeakSet()
    gl.getUniformLocation = function (program, name) {
      const location = lookup.call(this, program, name)
      if (location && name === 'hours') hours.add(location)
      return location
    }
    gl.uniform2f = function (location, night, power) {
      if (hours.has(location)) window.darkness = night
      return write.call(this, location, night, power)
    }
  })
  await page.reload()
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: 90000 })
  await page.click('#start')
  const width = await page.evaluate(() => {
    const canvas = document.querySelector('canvas')
    const gl = canvas.getContext('webgl2')
    const parameter = gl.getProgramParameter.bind(gl)
    const extension = gl.getExtension.bind(gl)
    gl.getExtension = (name) => name === 'KHR_parallel_shader_compile'
      ? { COMPLETION_STATUS_KHR: 0x91b1 } : extension(name)
    window.polls = 0
    gl.getProgramParameter = (program, key) => {
      if (key !== 0x91b1) return parameter(program, key)
      window.polls++
      return false
    }
    HTMLAnchorElement.prototype.click = function () {
      window.saved = { name: this.download, darkness: window.darkness }
    }
    document.querySelector('[data-hour="12"]').click()
    document.querySelector('[data-season="winter"]').click()
    document.querySelector('[data-hour="7.5"]').click()
    document.querySelector('#photo').click()
    return canvas.width
  })
  // A stalled compiler must not trap the visitor or start a daylight exposure.
  await page.waitForFunction(() => window.polls >= 8)
  assert.equal(await page.$eval('canvas', (el) => el.width), width)
  assert.equal(await page.$eval('#capture-progress', (el) => el.value), 0)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#capture:not([open])', { timeout: 3000 })
  assert.equal(await page.evaluate(() => !!window.saved), false)
  await page.evaluate(() => {
    window.polls = 0
    document.querySelector('#photo').click()
  })
  await page.waitForFunction(() => window.polls >= 6)
  await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2')
    delete gl.getProgramParameter
    delete gl.getExtension
  })
  await page.waitForFunction(() => !!window.saved, { timeout: 60000 })
  const saved = await page.evaluate(() => window.saved)
  assert.match(saved.name, /-07-30\.jpg$/)
  assert.ok(saved.darkness > 0)
  await page.waitForSelector('canvas[data-night]', { timeout: 30000 })
  await page.waitForFunction(() => window.darkness > 0, { timeout: 5000 })
  assert.equal(await page.$eval('time', (el) => el.textContent), '07:30')
  await page.keyboard.press('z')
  await page.waitForFunction(() => document.querySelector('time').textContent !== '07:30', { timeout: 5000 })
  await page.keyboard.press('z')
  await page.evaluate(() => document.querySelector('[data-hour="12"]').click())
  await page.waitForFunction(() => window.darkness === 0, { timeout: 5000 })
  assert.deepEqual(errors, [])
  console.log('Light controls accessible across four viewports and languages', stats)
} finally {
  server.httpServer.close()
  await browser.close()
}
