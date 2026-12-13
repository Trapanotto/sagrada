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
  await page.click('canvas')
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
  await forward(() => readEye()[2] > -4170)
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
}
