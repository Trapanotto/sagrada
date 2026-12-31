// node tests/shot.mjs <out dir> [tier] [WxH] [place|x,y,z,tx,ty,tz ...]@hour — pictures from the built visit.
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'
import { browserPath } from '../bake/browser.mjs'
const [out, tier = 'high', size = '1280x720', ...views] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' }, logLevel: 'error' })
const url = `http://127.0.0.1:${server.httpServer.address().port}/`
const [width, height] = size.split('x').map(Number)
const browser = await puppeteer.launch({ executablePath: browserPath, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], protocolTimeout: 120000 })
try {
  const page = await browser.newPage()
  page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 1500)) })
  page.on('pageerror', (e) => console.log('error', e.message))
  await page.setViewport({ width, height, deviceScaleFactor: 1, hasTouch: height > width, isMobile: height > width })
  await page.goto(`${url}?q=${tier}&capture&lang=de`)
  await page.waitForFunction('window.sagrada', { timeout: 60000 })
  await page.evaluate(() => { const g = window.sagrada.governor; g.frame = () => {}; g.scale = 1; window.dispatchEvent(new Event('resize')) })
  for (const view of views) {
    const [where, hour] = view.split('@')
    await page.evaluate(async (where, hour) => {
      const s = window.sagrada, p = s.places.find((p) => p.id === where)
      const v = p ? [...p.eye, ...p.at] : where.split(',').map(Number)
      s.go(v.slice(0, 3), v.slice(3), hour ? Number(hour) : p?.hour)
      const t = performance.now()
      let calm = 0
      while (calm < 8 && performance.now() - t < 20000) { await new Promise((r) => setTimeout(r, 60)); calm = s.world.busy ? 0 : calm + 1 }
    }, where, hour)
    const name = `${out}/${tier}-${where.replaceAll(',', '_')}-${hour ?? ''}.jpg`
    await page.screenshot({ path: name, type: 'jpeg', quality: 88 })
    console.log(name, JSON.stringify(await page.evaluate(() => window.sagrada.state())))
  }
} finally { await browser.close(); await new Promise((r) => server.httpServer.close(r)); process.exit(0) }
