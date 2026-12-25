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
  const enter = async (hash) => {
    await key('m')
    await page.click('#areas button:last-child')
    await page.click('[data-street="#' + hash + '"]')
    await page.waitForSelector('#mode[aria-pressed="false"]')
  }
  await enter('avenida')
  // Choosing the street already took the mouse.
  await page.waitForSelector('main.looking')
  await forward(() => readEye()[0] > 206)
  await key('f')
  await page.keyboard.down('Space')
  await page.waitForFunction(() => readEye()[1] > 5)
  await page.keyboard.up('Space')
  await forward(() => readEye()[0] > 241)
  await key('f')
  await page.waitForFunction(() => readEye()[1] < 2)
  const [x, y] = await location()
  assert.ok(x > 241 && Math.abs(y - 1.67) < 0.01)
  await key('m')
  await page.click('#show-map')
  assert.ok(
    await page.$eval('#map', (svg) => {
      const box = svg.viewBox.baseVal
      return (
        svg.classList.contains('city') &&
        Math.abs(box.x + box.width / 2 - readEye()[0]) < 0.01 &&
        svg.querySelector('#buildings').getAttribute('d').length > 100
      )
    }),
  )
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
  await key('m')
  await page.click('#areas button:last-child')
  await page.click('[data-street="#strand"] + button')
  await page.waitForFunction(() => Math.hypot(readEye()[0] + 2399, readEye()[2] - 2825) > 1)
  assert.ok((await location())[0] < -2300, 'The walk must start at the harbour')
  await key('Escape')
  console.log('City OK: crossing on foot, flight, landing, local map, return route, hill, shore and harbour')
  await checkAtlas(page)
  await checkBasement(page)
}

async function checkBasement(page) {
  const key = (k) => page.keyboard.press(k)
  await key('c')
  await page.click('#decks [data-h="-10"]')
  await page.click('#map-destinations button:first-child')
  await page.waitForFunction(() => Math.abs(readEye()[1] + 8.33) < 0.04 && readEye()[2] < -91.9)
  await key('c')
  await page.waitForSelector('#decks [data-h="-10"][aria-pressed="true"]')
  await page.click('#decks [data-h="-18"]')
  await page.click('#map-destinations button:first-child')
  await page.waitForFunction(() => readEye()[1] < -15)
  await key('f')
  assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
  await page.keyboard.down('w')
  await page.waitForFunction(() => readEye()[0] > -31)
  await page.keyboard.up('w')
  await page.evaluate(() => (location.hash = 'karte/31/-82.54'))
  await page.waitForFunction(() => Math.abs(readEye()[0] - 31) < 0.05 && readEye()[1] > 1)
  await page.waitForSelector('#passage:not([hidden])')
  await page.keyboard.down('Shift')
  await key('e')
  await page.waitForFunction(() => readEye()[1] < -8.32 && readEye()[2] > -82.61, { timeout: 60000 })
  await page.keyboard.up('Shift')
  console.log('Underground OK: floor plans, crypt, platform walk and lift')
}

async function checkAtlas(page) {
  const key = (k) => page.keyboard.press(k)
  const visible = () => page.waitForSelector('#city-map', { visible: true })
  const closed = () => page.waitForSelector('dialog[open]', { hidden: true })
  await key('f')
  await key('c')
  await visible()
  const { x, y, width, height } = await page.$eval('#city-map', (c) => c.getBoundingClientRect().toJSON())
  const at = (u, v) => [x + u * width, y + v * height]
  await page.mouse.click(...at(0.52, 0.978))
  await page.waitForSelector('#map-note:not([hidden])')
  await page.mouse.move(...at(0.64, 0.35))
  await page.mouse.down()
  await page.mouse.move(...at(0.5, 0.5), { steps: 4 })
  await page.mouse.up()
  await visible()
  await page.mouse.wheel({ deltaY: -200 })
  for (const action of ['zoom-in', 'zoom-out', 'locate', 'fit-city']) await page.click('#' + action)
  await page.mouse.click(...at(0.63, 0.455))
  await closed()
  const hash = await page.evaluate(() => location.hash)
  assert.match(hash, /^#karte\//)
  const [, u, v] = hash.split('/').map(Number)
  assert.ok(u > 900 && v < 0)
  await page.waitForFunction((a, b) => Math.hypot(readEye()[0] - a, readEye()[2] - b) < 0.05, {}, u, v)
  assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
  await key('m')
  await page.click('#show-city')
  await visible()
  assert.equal(await page.$$eval('#map-destinations button', (b) => b.length), 13)
  await page.click('#map-destinations button:nth-child(2)')
  await page.waitForSelector('main.looking')
  await page.waitForFunction(() => Math.abs(readEye()[0] - 194) < 0.02)
  await key('k')
  await closed()
  await key('c')
  await visible()
  await key('ArrowRight')
  await key('Enter')
  await closed()
  await page.waitForFunction(() => readEye()[0] > 600)
  await key('m')
  await page.click('#show-map')
  await page.click('#map')
  await closed()
  await key('c')
  await visible()
  await key('c')
  await closed()
  console.log('Atlas OK: water, pan, zoom, arbitrary click, walking mode, presets, keyboard and local map')
}
