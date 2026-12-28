import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = [], requests = []
  const key = k => page.keyboard.press(k)
  const click = s => page.click(s)
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => {
    if (r.url().includes('/walks/stops/')) requests.push(r.url())
  })
  await page.setViewport({ width: 1120, height: 760 })
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht#ort/3')
  await begin(page)
  const fits = () => page.$eval('dialog', d => d.scrollWidth <= d.clientWidth)
  const progress = () => page.$$eval('#choices small', badges => badges.map(b => b.textContent))
  const resume = '#choices article:nth-child(5) .resume-walk'
  const pick = i => '#choices article:nth-child(' + i + ') .pick-stop'
  const decode = () => page.$$eval('#itinerary-list img', async images => {
    await Promise.all(images.map(img => img.decode()))
    return images.length
  })
  await key('g')
  assert.equal(requests.length, 0)
  await page.$$eval('#choices img', imgs => Promise.all(imgs.map(img => img.decode())))
  assert.equal(await page.$$eval('#choices article', els => els.length), 6)
  for (let i = 1; i <= 6; i++) {
    await click(pick(i))
    assert.equal(await decode(), 5)
    if (i === 6) {
      const vault = '#itinerary-list button:nth-child(3) strong'
      assert.equal(await page.$eval(vault, el => el.textContent), 'Fächergewölbe')
      assert.ok(await page.$eval(vault, el => el.offsetHeight <= parseFloat(getComputedStyle(el).fontSize) * 1.5))
    }
    await click('#walk-map-toggle')
    await page.focus('.walk-heights button')
    assert.equal(await page.$$eval('.walk-dots circle', dots => dots.length), 5)
    assert.equal(await page.$('#walk-map .room') !== null, i === 4)
    for (let j = 1; j <= 5; j++) {
      if (j > 1) await key('ArrowRight')
      const state = await page.evaluate(() => {
        const b = document.querySelector('.walk-heights button[aria-pressed=true]')
        const cards = document.querySelectorAll('#itinerary-list button:not([hidden])')
        const pin = document.querySelector('.walk-eye circle').getBoundingClientRect()
        const box = document.querySelector('#walk-map svg').getBoundingClientRect()
        return {
          index: b.textContent, focused: b === document.activeElement, count: cards.length,
          title: cards[0].querySelector('strong').textContent, caption: document.querySelector('#walk-map output').textContent,
          onMap: pin.width > 0 && pin.left > box.left && pin.right < box.right && pin.top > box.top && pin.bottom < box.bottom,
        }
      })
      assert.equal(state.index, String(j))
      assert.ok(state.focused && state.onMap && state.caption.startsWith(state.title), JSON.stringify(state))
      assert.equal(state.count, 1)
      if (i === 4) assert.match(state.caption, /-8,3 m/)
      if (i === 2 && j === 5) assert.match(state.caption, /145 m/)
    }
    if (i === 2) {
      const angle = await page.$eval('.walk-eye', el => el.transform.baseVal.getItem(1).angle)
      assert.ok(Math.abs(angle - Math.atan2(103, 121) * 180 / Math.PI) < .001)
    }
    assert.equal(await page.$$eval('.walk-heights .below', buttons => buttons.length), i === 4 ? 5 : 0)
    await key('Home')
    assert.equal(await page.$eval('.walk-heights button:focus', b => b.textContent), '1')
    await key('End')
    assert.equal(await page.$eval('.walk-heights button:focus', b => b.textContent), '5')
    assert.equal(requests.length, i * 5)
    assert.equal(new URL(page.url()).hash, '#ort/3')
    assert.ok(await fits())
    await key('Escape')
    await page.waitForSelector('#selection:not([hidden])', {timeout:3000})
    assert.ok(await page.$eval(pick(i), button => document.activeElement === button))
  }
  assert.ok((await progress()).every(t => t.endsWith('0 / 5')))
  await key('Escape')
  await page.setViewport({ width: 320, height: 640 })
  for (const [lang, title] of [['en','Harp'], ['es','Arpa'], ['ca','Arpa'], ['de','Harfe']]) {
    await page.select('#lang', lang)
    await key('g')
    assert.ok(await fits())
    await click(pick(5))
    await decode()
    assert.ok(await fits())
    await click('#walk-map-toggle')
    await click('.walk-heights button:nth-child(3)')
    const height = {en:'Camera height', es:'Altura de la cámara', ca:'Altura de la càmera', de:'Kamerahöhe'}
    assert.ok(await page.$eval('#walk-map output', (el, word) => el.textContent.includes(word), height[lang]))
    assert.ok(await fits())
    const third = '#itinerary-list button:nth-child(3)'
    assert.equal(await page.$eval(third + ' strong', b => b.textContent), title)
    const note = await page.$eval(third + ' span span', b => b.textContent)
    await page.focus(third)
    await key('Enter')
    assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/3')
    assert.equal(await page.$eval('h1', h => h.textContent), title)
    assert.equal(await page.$eval('time', t => t.textContent), '08:00')
    assert.equal(await page.$eval('#observation p', p => p.textContent), note)
    await key('g')
    const labels = { de: 'Weiter', en: 'Resume', es: 'Continuar', ca: 'Continua' }
    assert.equal(await page.$eval(resume, b => b.textContent), labels[lang] + ' · 4 →')
    assert.ok((await progress())[4].endsWith('1 / 5'))
    await click(pick(5))
    assert.equal(await page.$$eval('.stop-seen', badges => badges.length), 1)
    assert.equal(await page.$eval(third, b => b.getAttribute('aria-current')), 'step')
    await click('#walk-map-toggle')
    assert.equal(await page.$eval('.walk-heights button[aria-pressed=true]', b => b.textContent), '3')
    await click('#walk-map-toggle')
    assert.equal(await page.$$eval('#itinerary-list button:not([hidden])', cards => cards.length), 5)
    await click('#back-to-walks')
    await key('Escape')
  }
  await key('g')
  await click(resume)
  assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/4')
  await key('n')
  await page.reload()
  await begin(page)
  await page.setViewport({ width: 1024, height: 740 })
  await key('g')
  assert.equal((await progress())[4], 'Besucht · 3 / 5')
  assert.equal(await page.$eval(resume, b => b.title), 'Maria mit Kind')
  await click(resume)
  assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/1')
  await key('g')
  await click(resume)
  assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/2')
  await key('g')
  assert.equal((await progress())[4], '✓ Besucht · 5 / 5')
  assert.ok(await page.$eval(resume, b => b.hidden))
  await click('#choices article:nth-child(5) .tour-card')
  assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/1')
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } })
  })
  await page.goto(server.resolvedUrls.local[0] + '?qualitaet=leicht&lang=de#rundgang/skulptur/5')
  await begin(page)
  await key('g')
  assert.equal((await progress())[4], 'Besucht · 1 / 5')
  await click(resume)
  assert.equal(new URL(page.url()).hash, '#rundgang/skulptur/1')
  assert.deepEqual(errors, [])
  console.log('30 decoded previews, five per tour on demand, keyboard return, exact stop and hour, resume after reload and blocked storage in four languages OK')
} finally {
  await browser.close()
  await server.close()
}
