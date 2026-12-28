// Capture the actual tour poses and light settings from a production preview.
import { mkdirSync } from 'node:fs'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const gallery = process.argv.includes('--gallery')
const folder = gallery ? 'public/gallery' : 'public/walks/stops'
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.setViewport(gallery ? { width: 1200, height: 750 } : { width: 360, height: 225 })
  await page.goto(server.resolvedUrls.local[0] + (gallery ? '?qualitaet=hoch' : ''))
  await begin(page)
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  const covers = await page.$$eval('#choices img', imgs => imgs.map(img => img.src.split('/').pop().split('.')[0]))
  mkdirSync(folder, { recursive: true })
  const requested = process.env.TOUR
  if (requested && !covers.includes(requested)) throw new Error('Unknown tour: ' + requested)
  for (const cover of covers) {
    if (requested && cover !== requested) continue
    await page.evaluate(c => location.hash = '#rundgang/' + c + '/1', cover)
    await page.waitForFunction(c => location.hash === '#rundgang/' + c + '/1' &&
      document.querySelector('#steps button:first-child[aria-current=true]'), {}, cover)
    const count = await page.$$eval('#steps button', buttons => buttons.length)
    for (let i = 1; i <= count; i++) {
      if (i > 1) await page.keyboard.press('n')
      await page.waitForSelector('#steps button:nth-child(' + i + ')[aria-current=true]')
      await page.keyboard.press('h')
      await page.waitForSelector('main[hidden]')
      await page.evaluate(async (frames) => {
        for (let j = 0; j < frames; j++) await new Promise(requestAnimationFrame)
      }, gallery ? 32 : 8)
      const path = folder + '/' + cover + '-' + i + '.webp'
      const data = await page.screenshot({ path, type: 'webp', quality: gallery ? 86 : 78 })
      console.log(path, data.length)
      await page.keyboard.press('Escape')
    }
  }
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
