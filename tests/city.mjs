import assert from 'node:assert/strict'

// Use actual input and the camera matrix from the scene pass. The first
// seven metres of this boulevard are still inside the old 400 m square.
export async function checkCity(page) {
  const key = (k) => page.keyboard.press(k)
  const location = async () => page.evaluate(() => window.readEye())
  const forward = async (predicate) => {
    await page.keyboard.down('Shift')
    await page.keyboard.down('w')
    try {
      await page.waitForFunction(predicate, { timeout: 20000 })
    } finally {
      await page.keyboard.up('w')
      await page.keyboard.up('Shift')
    }
  }
  // The far places keep their links. The page itself no longer points to them.
  const enter = async (hash) => {
    await page.evaluate((h) => (location.hash = h), hash)
    await page.waitForSelector('#mode[aria-pressed="false"]')
  }
  await enter('avenida')
  await page.waitForFunction(() => readEye()[0] === 194)
  // Only the compass should change while the local drawing is out of range.
  await page.waitForSelector('#minimap.distant .beacon', { visible: true })
  assert.equal(await page.$eval('.beacon strong', el => el.textContent), '202 m')
  const hiddenMap = await page.evaluateHandle(() => {
    let writes = 0
    const observer = new MutationObserver((records) => (writes += records.length))
    observer.observe(document.querySelector('#minimap .plan'), { attributes: true, subtree: true })
    return () => {
      observer.disconnect()
      return writes
    }
  })
  await forward(() => readEye()[0] > 206)
  assert.equal(await hiddenMap.evaluate((stop) => stop()), 0)
  await hiddenMap.dispose()
  assert.notEqual(await page.$eval('.beacon strong', el => el.textContent), '202 m')
  await key('f')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => readEye()[1] > 5)
  await page.keyboard.up('Space')
  await forward(() => readEye()[0] > 241)
  await key('f')
  // The visitor falls, gives at the knees and stands upright again.
  await page.waitForFunction(() => readEye()[1] < 2)
  await page.waitForFunction(() => Math.abs(readEye()[1] - 1.67) < 0.01)
  await new Promise((r) => setTimeout(r, 700))
  const [x, y] = await location()
  assert.ok(x > 241 && Math.abs(y - 1.67) < 0.01)
  // Out here the map still shows the basilica, without a mark for the visitor.
  await key('c')
  await page.waitForSelector('#plan .church')
  assert.equal(await page.$('#plan .visitor'), null)
  await key('Escape')
  await enter('placa')
  await page.waitForFunction(() => readEye()[0] > 1200)
  await key('b')
  await page.evaluate(() =>
    Array.from(document.querySelectorAll('#targets button'))
      .find((b) => b.textContent === 'Geburtsfassade')
      .click(),
  )
  await page.waitForFunction(() => Math.hypot(readEye()[0] - 1221, readEye()[2] - 1000) > 1)
  await key('Escape')
  await enter('huegel')
  await page.waitForFunction(() => readEye()[1] > 400)
  const high = (await location())[1]
  await forward(() => readEye()[2] > -5875)
  assert.ok((await location())[1] < high)
  await enter('strand')
  await page.waitForFunction(() => readEye()[1] < 0)
  await key('f')
  await forward(() => readEye()[2] > 2850)
  await key('f')
  await page.waitForSelector('#landing-hint:not([hidden])')
  assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'true')
  await enter('hafen')
  await page.waitForFunction(() => readEye()[0] < -2300 && readEye()[1] > 1)
  console.log('City OK: crossing on foot, flight, landing, return route, hill, shore and harbour')
  await checkAtlas(page)
  await checkBasement(page)
}

async function checkBasement(page) {
  const key = (k) => page.keyboard.press(k)
  await key('c')
  await page.click('#decks [data-h="-10"]')
  await page.click('#map-destinations [data-hash="#krypta"]')
  await page.waitForFunction(() => Math.abs(readEye()[1] + 8.33) < 0.04 && readEye()[2] < -91.9)
  await key('c')
  await page.waitForSelector('#decks [data-h="-10"][aria-pressed="true"]')
  await page.click('#decks [data-h="-18"]')
  await page.click('#map-destinations button:first-child')
  await page.waitForFunction(() => readEye()[1] < -15)
  // Count writes to the live region while walking along the same platform.
  const observer = await page.evaluateHandle(() => {
    let writes = 0
    const observer = new MutationObserver((records) => (writes += records.length))
    observer.observe(document.querySelector('#number'), { childList: true })
    return () => {
      observer.disconnect()
      return writes
    }
  })
  await key('f')
  assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
  await page.keyboard.down('w')
  await page.waitForFunction(() => readEye()[0] > -31)
  await page.keyboard.up('w')
  assert.equal(await observer.evaluate((stop) => stop()), 0)
  await observer.dispose()
  await page.evaluate(() => (location.hash = 'karte/31/-82.54'))
  await page.waitForFunction(() => Math.abs(readEye()[0] - 31) < 0.05 && readEye()[1] > 1)
  await page.waitForSelector('#passage:not([hidden])')
  await page.keyboard.down('Shift')
  await key('e')
  await page.waitForFunction(() => readEye()[1] < 0)
  await key('Escape')
  assert.match(await page.$eval('#passage', (el) => el.textContent), /Weiterfahren/)
  const paused = await page.evaluate(() => readEye()[1])
  await page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
  })
  assert.equal(await page.evaluate(() => readEye()[1]), paused)
  await key('e')
  assert.match(await page.$eval('#passage', (el) => el.textContent), /Pause/)
  await page.waitForFunction(() => readEye()[1] < -8.32 && readEye()[2] > -82.61, { timeout: 60000 })
  await page.keyboard.up('Shift')
  console.log('Underground OK: floor plans, crypt, platform walk and lift')
}

async function checkAtlas(page) {
  const key = (k) => page.keyboard.press(k)
  const visible = () => page.waitForSelector('#plan', { visible: true })
  const closed = () => page.waitForSelector('dialog[open]', { hidden: true })
  const at = (x, z) =>
    page.$eval(
      '#plan',
      (svg, x, z) => {
        const p = new DOMPoint(x, z).matrixTransform(svg.getScreenCTM())
        return [p.x, p.y]
      },
      x,
      z,
    )
  await key('c')
  await visible()
  const names = await page.$$eval('#map-destinations button', (all) => all.map((b) => b.textContent))
  assert.equal(names.length, 9)
  assert.ok(!/Barcelona|Eixample|Strand|Hafen|Glòries/.test(names.join()))
  // No name may cover another or leave the plan.
  const crowded = () => page.evaluate(() => {
    const frame = document.querySelector('.map-frame').getBoundingClientRect()
    const all = [...document.querySelectorAll('#map-destinations button')].map((b) => [b.textContent, b.getBoundingClientRect()])
    return all.flatMap(([name, a], i) => [
      ...(a.left < frame.left || a.right > frame.right || a.top < frame.top || a.bottom > frame.bottom ? [name] : []),
      ...all.slice(i + 1).flatMap(([other, b]) => (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom ? [name + ' / ' + other] : [])),
    ])
  })
  assert.deepEqual(await crowded(), [])
  const drawing = await page.$('#plan .church')
  const destination = await page.$('#map-destinations button')
  await key('c')
  await closed()
  await key('c')
  await visible()
  for (const item of [drawing, destination]) {
    assert.ok(await item.evaluate((node) => node.isConnected), 'Reopening a floor should reuse the map')
    await item.dispose()
  }
  // At intermediate widths translated names must still fit before switching to the legend.
  await page.$eval('.map-frame', (el) => (el.style.width = '520px'))
  for (const lang of ['es', 'ca', 'en', 'de']) {
    await page.select('#lang', lang)
    for (const h of [-10, -18, 0]) {
      await page.click(`#decks [data-h="${h}"]`)
      assert.deepEqual(await crowded(), [], lang + ' ' + h)
      assert.ok(await page.$eval('dialog[open]', (d) =>
        document.getElementById(d.getAttribute('aria-labelledby')) === d.querySelector('#atlas h2')))
    }
  }
  await page.$eval('.map-frame', (el) => el.style.removeProperty('width'))
  // A free spot in the western square.
  await page.mouse.click(...(await at(-70, -36)))
  await closed()
  await page.waitForSelector('main.looking')
  assert.match(await page.evaluate(() => location.hash), /^#karte\//)
  await page.waitForFunction(() => Math.hypot(readEye()[0] + 70, readEye()[2] + 36) < 12)
  assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
  await key('m')
  await page.click('#show-map')
  await visible()
  await page.click('#map-destinations [data-hash="#platz"]')
  await closed()
  await page.waitForFunction(() => Math.abs(readEye()[0] - 64) < 0.02)
  await key('c')
  await visible()
  await page.focus('#map-destinations [data-hash="#ort/3"]')
  await key('Enter')
  await closed()
  await page.waitForFunction(() => Math.abs(readEye()[2] + 55) < 0.05)
  await key('c')
  await visible()
  await key('c')
  await closed()
  console.log('Map OK: names, free spot, walking mode, presets and keyboard')
}
