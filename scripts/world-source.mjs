import { createServer } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from '../tests/browser.mjs'

export async function source(run) {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, hmr: false },
    plugins: [
      {
        name: 'model-bake',
        configureServer(server) {
          server.middlewares.use('/bake.html', (_, res) => {
            res.setHeader('Content-Type', 'text/html')
            res.end('<!doctype html><link rel="icon" href="data:,"><title>Bake</title>')
          })
        },
      },
    ],
  })
  await server.listen()
  const browser = await puppeteer.launch({ executablePath, protocolTimeout: 600000 })
  try {
    const page = await browser.newPage()
    page.on('console', (msg) => console.log(msg.text().slice(0, 200)))
    await page.goto(server.resolvedUrls.local[0] + 'bake.html?qualitaet=leicht')
    await page.evaluate(async () => {
      const { site } = await import('/src/site.ts')
      const { meter } = await import('/src/meter.ts')
      const { visibleStage } = await import('/src/fabric.ts')
      window.world = await site(meter(() => {}))
      window.world.items = window.world.scene.children.filter(
        (m) => visibleStage(m.userData.stage) && m.userData.era !== 'complete',
      )
    })
    return await run(page)
  } finally {
    await browser.close()
    await server.close()
  }
}
