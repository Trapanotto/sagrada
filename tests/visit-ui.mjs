import { checkAccessibility } from './axe.mjs'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { freeMouse } from './mouse.mjs'
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  // On Mesa the browser protocol must outlive the scene readiness check.
  protocolTimeout: process.env.CI ? 420000 : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const startupTimeout = process.env.CI ? 180000 : 90000
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  // Keep a tap short even when a software-rendered frame takes several seconds.
  // Sending both events together avoids turning it into a long press while
  // Puppeteer waits for the touchStart acknowledgement.
  const input = await page.createCDPSession()
  const tap = async (selector) => {
    const el = await page.waitForSelector(selector, { visible: true })
    await el.scrollIntoView()
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    // A slow resize can outlast the toolbar's idle timer. Wake it before
    // measuring. Retry only if Chrome delivered no click to this control.
    const clicked = await el.evaluateHandle(button => {
      const result = { received: false }
      button.addEventListener('click', e => { result.received = e.isTrusted }, { once: true, capture: true })
      return result
    })
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        await page.keyboard.press('Shift')
        await page.waitForFunction(button => {
          const rect = button.getBoundingClientRect()
          const x = (Math.max(0, rect.left) + Math.min(innerWidth, rect.right)) / 2
          const y = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2
          return button.contains(document.elementFromPoint(x, y))
        }, {}, el)
        const { x, y } = await el.clickablePoint()
        if (await clicked.evaluate(state => state.received)) return
        const timestamp = Date.now() / 1000
        await Promise.all([
          input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }], timestamp }),
          input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: timestamp + 0.05 }),
        ])
        try {
          await page.waitForFunction(state => state.received, { polling: 100, timeout: 5000 }, clicked)
          return
        } catch (error) {
          if (error.name !== 'TimeoutError' || attempt) throw error
          console.log('Touch did not activate', selector, 'after resize or idle, waking controls')
        }
      }
    } finally {
      await clicked.dispose()
    }
  }
  const key = (k) => page.keyboard.press(k)
  const click = (s) => page.click(s)
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + name + '.jpg', quality: 87 })
  }
  const size = (width, height, touch = false) => page.setViewport({ width, height, hasTouch: touch, isMobile: touch })
  const load = async () => {
    await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht&lang=de')
    await page.waitForSelector('aside.ready #start', { visible: true, timeout: startupTimeout })
  }
  const targets = async (selectors) => {
    const misses = await page.evaluate(
      (selectors) =>
        selectors.filter((s) => {
          const el = document.querySelector(s)
          const box = el.getBoundingClientRect()
          return (
            box.x < 0 ||
            box.right > innerWidth + 0.5 ||
            box.y < 0 ||
            box.bottom > innerHeight + 0.5 ||
            !el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
          )
        }),
      selectors,
    )
    assert.deepEqual(misses, [])
  }
  await size(1360, 820)
  await load()
  const duplicateIds = await page.$$eval('[id]', (els) =>
    els.filter((e) => document.getElementById(e.id) !== e).map((e) => e.id),
  )
  assert.deepEqual(duplicateIds, [])
  await shot('desk')
  await checkAccessibility(page, '3D welcome')
  await click('#choose')
  await page.waitForSelector('dialog[open] #plan .visitor')
  await shot('map')
  await key('Escape')
  await page.waitForSelector('dialog:not([open])')
  await click('#start-tour')
  await click('#choices .tour-card')
  await page.waitForSelector('aside[hidden]')
  await key('Escape')
  await page.waitForSelector('main:not(.looking)')
  await shot('tour')
  await checkAccessibility(page, '3D tour')
  await click('#toolbox-toggle')
  assert.ok(await page.$eval('#visit-gallery', a => a.search === '?lang=de' && a.hash === location.hash && a.hash.startsWith('#rundgang/')))
  await click('#visit-action')
  await page.waitForSelector('dialog[open] #itinerary:not([hidden])')
  assert.equal(await page.$$eval('#itinerary-list button', (buttons) => buttons.length), 5)
  await click('#close')
  await click('#leave')
  await shot('room')
  await page.focus('#menu')
  await key('Enter')
  await page.waitForSelector('dialog[open] #close:focus')
  await checkAccessibility(page, '3D places')
  await key('Escape')
  await page.waitForSelector('#menu:focus')
  await click('#toolbox-toggle')
  await click('#visit-action')
  await page.waitForSelector('dialog[open] #foot:not([hidden])')
  await click('#close')
  await click('#toolbox-toggle')
  await shot('more')
  await key('Escape')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'toolbox-toggle')
  await click('#toolbox-toggle')
  await click('#cinema')
  await page.waitForSelector('main[hidden]')
  await key('Escape')
  await page.waitForSelector('main:not([hidden])')
  await size(390, 844, true)
  await load()
  await shot('mobile')
  for (const [w, h] of [
    [320, 568],
    [568, 320],
    [390, 844],
  ]) {
    await size(w, h, true)
    await shot('home' + w)
    for (const [lang, title] of [
      ['en', 'Guided tours'],
      ['ca', 'Visites guiades'],
      ['es', 'Visitas guiadas'],
      ['de', 'Geführte Rundgänge'],
    ]) {
      await click('#start-lang [lang=' + lang + ']')
      assert.equal(await page.$eval('#start-tour span', (el) => el.textContent), title)
      await targets(['#gallery-link', '#start', '#start-tour', '#choose', '#start-lang [lang=en]', '#save-data'])
    }
  }
  await tap('#choose')
  await page.waitForSelector('dialog[open] #map-destinations', { visible: true })
  await tap('#map-destinations [data-hash="#platz"]')
  await page.waitForSelector('aside[hidden]')
  await page.waitForSelector('dialog:not([open])')
  await shot('walk')
  assert.ok(
    await page.$eval('#tip', (tip) => {
      const box = tip.getBoundingClientRect()
      return ['#pad', '#jump', '#minimap', '#arrival', 'footer'].every((selector) => {
        const r = document.querySelector(selector).getBoundingClientRect()
        return r.right <= box.left || r.left >= box.right || r.top >= box.bottom || r.bottom <= box.top
      })
    }),
  )
  await key('Shift')
  await targets(['#toolbox-toggle'])
  await tap('#toolbox-toggle')
  await page.waitForSelector('#toolbox-toggle[aria-expanded="true"]', { visible: true })
  await page.waitForSelector('#extras:not([hidden]) #cinema', { visible: true })
  await shot('touchtools')
  await targets(['#open-atlas', '#sound', '#photo', '#cinema'])
  await tap('#cinema')
  await page.waitForSelector('main[hidden]')
  await page.touchscreen.touchStart(190, 400)
  await page.touchscreen.touchMove(230, 450)
  await page.touchscreen.touchEnd()
  assert.equal(await page.$eval('main', (el) => el.hidden), true)
  await page.touchscreen.tap(190, 400)
  await page.waitForSelector('main:not([hidden])', { timeout: process.env.CI ? 30000 : 4000 })
  for (const [w, h] of [
    [320, 568],
    [568, 320],
    [390, 844],
    [930, 680],
  ]) {
    await size(w, h, true)
    if (w === 320 || w === 568) {
      await page.touchscreen.tap(w / 2, h / 2)
      await page.waitForSelector('main.quiet')
      assert.equal(await page.$eval('#mode', el => getComputedStyle(el).opacity), '0')
      await shot('idle' + w)
      await targets(['#menu'])
      await page.tap('#menu')
      await page.waitForSelector('dialog[open] #places:not([hidden])')
      await page.tap('#close')
      await page.waitForSelector('dialog:not([open])')
    } else await key('Shift')
    await shot('visit' + w)
    await targets(['#menu', '#walks', '#mode', '#toolbox-toggle', '#clock', '#guide', '#open-sights', '#back', '#next'])
  }
  await size(568, 320, true)
  await tap('#walks')
  await page.waitForSelector('dialog[open] #choices .tour-card', { visible: true })
  await tap('#choices .tour-card')
  await page.waitForSelector('dialog:not([open])')
  await page.waitForSelector('#leave', { visible: true })
  await shot('horizontal')
  await key('Shift')
  await targets([
    '#leave',
    '#walks',
    '#mode',
    '#toolbox-toggle',
    '#clock',
    '#guide',
    '#open-sights',
    '#jump',
    '#steps button',
  ])
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht#untergrund')
  await page.waitForSelector('dialog[open] #atlas[data-deck="-10"]', { timeout: startupTimeout })
  await tap('#close')
  await page.waitForSelector('aside.ready #start', { visible: true, timeout: startupTimeout })
  assert.deepEqual(errors, [])
  console.log('Landing, tour, map, tool menu, cinema and responsive controls OK')
} finally {
  await browser.close()
  await server.close()
}
