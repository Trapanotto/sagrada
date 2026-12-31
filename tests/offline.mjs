import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  // On Mesa the browser protocol must outlive the scene readiness check.
  protocolTimeout: process.env.CI ? 420000 : undefined,
  args: ['--enable-unsafe-swiftshader'],
})
let disconnected = false,
  broken = false
const server = await preview({
  base: '/sagrada/',
  preview: { host: '127.0.0.1', port: 0 },
  plugins: [
    {
      name: 'disconnect',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          if (disconnected) {
            req.socket.destroy()
            return
          }
          if (broken && req.url?.includes('/pack/')) {
            res.writeHead(503).end()
            return
          }
          next()
        })
      },
    },
  ],
})
try {
  const root = new URL('/sagrada/', server.resolvedUrls.local[0]).href
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = [],
    requests = []
  page.on('pageerror', (error) => {
    console.error(error)
    errors.push(error.message)
  })
  page.on('request', (r) => requests.push(r.url()))
  await page.setCacheEnabled(false)
  await page.setViewport({ width: 1200, height: 840 })
  const shot = async (name) => {
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + name + '.jpg', quality: 90, fullPage: true })
  }
  const click = (s) => page.click(s)
  const key = (k) => page.keyboard.press(k)
  const wait = (selector) => page.waitForSelector(selector, { timeout: 30000, visible: true })
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  const status = async (value) =>
    page.waitForFunction(
      (v) => document.querySelector('#status').textContent.includes(v),
      { timeout: 60000 },
      value,
    )
  const url = root + 'tour.html?lang=de'
  await page.goto(url)
  await wait('#photo')
  await page.$eval('#photo', (img) => img.decode())
  await shot('desktop')
  assert.ok(!requests.some((u) => /\/(pack|atelier)\/|assets\/(three|scene|carving|shaders)-/.test(u)))
  await key('ArrowRight')
  await page.waitForFunction(() => location.hash.endsWith('/2'))
  await page.select('#route', '4')
  await page.waitForFunction(() => location.hash.endsWith('skulptur/1'))
  await page.setViewport({ width: 390, height: 844 })
  await page.$eval('#photo', (img) => img.decode())
  await shot('phone')
  for (const lang of ['en', 'ca', 'es', 'de']) {
    await page.select('#lang', lang)
    assert.equal(await page.$eval('html', (el) => el.lang), lang)
    assert.ok(await fits())
  }
  await click('#offline')
  await wait('#basic:enabled')
  await shot('packages')
  await click('#basic')
  await status('Offline verfügbar · 2D')
  console.log('2D package saved')
  broken = true
  await click('#full')
  await status('fehlgeschlagen')
  broken = false
  disconnected = true
  await page.goto(url + '&reload=1#rundgang/aufstieg/2')
  await wait('nav a')
  for (let i = 0; i < 6; i++) {
    await page.select('#route', String(i))
    await page.waitForFunction(
      (n) => document.querySelector('nav').dataset.route === n,
      {},
      ['licht', 'aufstieg', 'stadt', 'krypta', 'skulptur', 'gewoelbe'][i],
    )
    for (let j = 1; j <= 5; j++) {
      await click('nav a:nth-child(' + j + ')')
      await page.waitForFunction(
        (n) => document.querySelector('#photo').src.endsWith('-' + n + '.webp'),
        {},
        j,
      )
      await page.$eval('#photo', (img) => img.decode())
      assert.ok(await page.$eval('#photo', (img) => img.naturalWidth === 1200 && img.alt.length > 15))
    }
  }
  console.log('All 30 photographs available offline after failed upgrade')
  disconnected = false
  await click('#offline')
  await wait('#full:enabled')
  await click('#full')
  await status('2D + 3D')
  console.log('Full package saved')
  disconnected = true
  await page.setViewport({ width: 800, height: 600 })
  await page.evaluate(() => localStorage.setItem('save-data', '1'))
  await page.goto(root + '?lang=de')
  await wait('#quick-walk[data-room=plaza]')
  await page.select('#quick-walk select', 'nave')
  await wait('#quick-walk[data-room=nave]')
  await page.evaluate(() => localStorage.removeItem('save-data'))
  console.log('Offline compact walk and room change OK')
  await page.goto(root + '?modell=1&lang=de')
  await page.waitForSelector('#quick-view.model #mini[data-level="2"]', { visible: true, timeout: 15000 })
  console.log('Offline miniature and refinement OK')
  await page.goto(root + '?lang=de&qualitaet=leicht#rundgang/licht/1')
  await begin(page, process.env.CI ? 240000 : 120000)
  await page.waitForSelector('html[data-complete]', { timeout: process.env.CI ? 360000 : 120000 })
  assert.equal(await page.$eval('h1', (el) => el.textContent), 'Säulenwald')
  await page.goto(url)
  await click('#offline')
  await wait('#remove')
  await click('#remove')
  await wait('#basic:enabled')
  assert.equal(
    await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('sagrada:')).length),
    0,
  )
  assert.deepEqual(errors, [])
  console.log('Offline 3D start and removal OK')
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
