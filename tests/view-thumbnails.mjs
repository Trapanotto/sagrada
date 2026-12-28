// Generate the catalogue images without duplicating tour photographs.
import { mkdirSync } from 'node:fs'
import { createServer, preview } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'
import { begin, freeMouse } from './mouse.mjs'

const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
const { studies, beyond } = await vite.ssrLoadModule('/src/route.ts')
const { sites } = await vite.ssrLoadModule('/src/below.ts')
const { viewImage } = await vite.ssrLoadModule('/src/viewImage.ts')
await vite.close()
const targets = [...Object.keys(sites), ...Object.keys(studies).filter(key => studies[key][0] !== beyond)]
  .filter(key => viewImage(key).startsWith('views/'))
  .sort((a, b) => Number(a === '#orgel') - Number(b === '#orgel'))
const requested = process.env.VIEW
if (requested && !targets.includes('#' + requested)) throw Error('Unknown or shared thumbnail: ' + requested)
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.setViewport({ width: 360, height: 225 })
  await page.goto(server.resolvedUrls.local[0] + '?lang=de&qualitaet=mittel')
  await begin(page)
  await page.waitForSelector('html[data-complete]', { timeout: 90000 })
  await page.addStyleTag({content:'body > :not(canvas) {visibility:hidden !important}'})
  mkdirSync('public/views', {recursive: true})
  for (const key of targets) {
    if (requested && key !== '#' + requested) continue
    const title = key === '#orgel' ? 'Orgel' : sites[key]?.[0] ?? studies[key][1][0]
    await page.evaluate(hash => location.hash = hash, key)
    await page.waitForFunction(name => document.querySelector('h1').textContent === name, {}, title)
    // A cold visit keeps daylight on screen until the night shaders are ready.
    if (studies[key]?.[3] > 18) await page.waitForSelector('body > canvas[data-night]', { timeout: 90000 })
    await page.evaluate(async () => {
      for (let i = 0; i < 24; i++) await new Promise(requestAnimationFrame)
    })
    const path = 'public/' + viewImage(key)
    const bytes = await page.screenshot({ path, type: 'webp', quality: 78 })
    console.log(path, bytes.length)
  }
} finally {
  await browser.close()
  await server.close()
}
