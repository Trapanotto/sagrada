import { begin, freeMouse } from './mouse.mjs'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await puppeteer.launch({
  headless: true,
  executablePath: [
    process.env.BROWSER_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
  ].find((p) => p && existsSync(p)),
})
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 250))
  })
  await page.setViewport({ width: 1440, height: 810 })
  const screenshot = async (name) => page.screenshot({ path: 'view-' + name + '.jpg', quality: 93 })
  const wait = async (text) =>
    page.waitForFunction(
      (text) => {
        const btn = document.querySelector('#passage')
        return !btn.hidden && btn.textContent.includes(text)
      },
      { timeout: 95000 },
      text,
    )
  const base = server.resolvedUrls.local[0]
  await page.goto(base + '#turm', { timeout: 90000 })
  await begin(page)
  await page.waitForSelector('html[data-complete]', { timeout: 120000 })
  await wait('Aufzug')
  await new Promise((r) => setTimeout(r, 700))
  await screenshot('lift')
  await page.keyboard.press('e')
  await wait('Pause')
  await page.keyboard.down('Shift')
  await page.waitForFunction(
    () => /↑  (1[4-9]|[2-5][0-9]) m/.test(document.querySelector('#passage').textContent),
    { timeout: 40000 },
  )
  await page.keyboard.press('Escape')
  await wait('Weiterfahren')
  await screenshot('kabine')
  await page.keyboard.press('e')
  await wait('Abstieg')
  await page.keyboard.up('Shift')
  await screenshot('steg')
  await page.click('#passage')
  await wait('Treppe')
  await new Promise((r) => setTimeout(r, 1600))
  await screenshot('abstieg')
  await page.keyboard.down('Shift')
  await page.waitForFunction(
    () =>
      // Once inside, the toccata plays and the hint offers to stop it.
      /^$|♪/.test(document.querySelector('#passage:not([hidden])')?.textContent ?? '') && document.querySelector('h1').textContent === 'Hochaltar',
    { timeout: 140000 },
  )
  await page.keyboard.up('Shift')
  await page.keyboard.press('b')
  await page.waitForSelector('#foot:not([hidden])')
  await screenshot('weg')
  await page.click('#targets button:nth-child(2)')
  await page.keyboard.down('Shift')
  await wait('Pause')
  await wait('Abstieg')
  await page.keyboard.up('Shift')
  await screenshot('weststeg')
  assert.deepEqual(errors, [])
  console.log('Beide Türme, Aufzugspause, Treppe, Hochaltar und Wechsel von Ost nach West geprüft')
} finally {
  await browser.close()
  await server.close()
}
