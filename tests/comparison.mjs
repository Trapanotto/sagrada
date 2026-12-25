import { freeMouse } from './mouse.mjs'
import puppeteer from 'puppeteer-core'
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
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.setViewport({ width: 1180, height: 900 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(new URL('../docs/vergleich/index.html', import.meta.url).href)
  const buttons = await page.$$('nav button')
  assert.equal(buttons.length, 5)
  const shots = []
  for (const b of buttons) {
    await b.click()
    const { names, contrast } = await page.evaluate(async () => {
      const names = [],
        contrast = []
      for (const img of document.images) {
        await img.decode()
        if (img.naturalWidth !== 1280 || img.naturalHeight !== 720) throw Error(img.src)
        names.push(img.src)
        // Browser file origins may taint a canvas. Test decoded pixel sizes and visibility.
        contrast.push(getComputedStyle(img).visibility)
      }
      return { names, contrast }
    })
    assert.equal(
      contrast.every((s) => s === 'visible'),
      true,
    )
    assert.equal(names.length, 2)
    shots.push(...names)
  }
  await page.click('#all')
  assert.equal(await page.$eval('input', (e) => e.value), '100')
  await page.click('#offline')
  assert.equal(await page.$eval('input', (e) => e.value), '0')
  await page.click('#reset')
  await page.focus('input')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.$eval('input', (e) => e.value), '51')
  assert.deepEqual(errors, [])
  console.log('5 image pairs decoded, comparison controls OK')
  await page.evaluate((names) => {
    document.body.innerHTML = '<div style="display:grid;grid-template-columns:1fr 1fr"></div>'
    for (const src of names) {
      const img = document.createElement('img')
      img.style.position = 'static'
      img.src = src
      document.querySelector('div').appendChild(img)
    }
    return Promise.all(Array.from(document.images, (img) => img.decode()))
  }, shots)
  await page.setViewport({ width: 972, height: 1368 })
  await page.screenshot({ path: 'view-comparison.jpg', quality: 95 })
  for (const group of ['details#geburt', 'ausbau#west', 'studien#kreuz', 'kunst#meer', 'nah#profil']) {
    await page.goto(new URL('../docs/vergleich/index.html?' + group, import.meta.url).href)
    const revisions = await page.$$('nav button')
    assert.equal(revisions.length, /^(kunst|nah)#/.test(group) ? 7 : 5)
    for (const button of revisions) {
      await button.click()
      const sizes = await page.evaluate(() =>
        Promise.all(
          [...document.images].map(async (img) => {
            await img.decode()
            return [img.naturalWidth, img.naturalHeight]
          }),
        ),
      )
      assert.deepEqual(sizes[0], sizes[1])
      assert.ok(sizes[0][0] >= 1280)
    }
    assert.deepEqual(errors, [])
    console.log(group, revisions.length, 'matched before/after pairs decoded')
  }
} finally {
  await browser.close()
}
