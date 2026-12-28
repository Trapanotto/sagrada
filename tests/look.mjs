import assert from 'node:assert/strict'

// Begin at the east forecourt with reduced motion so the view is independent
// of footsteps. Mouse deltas are native, the lock is the stand-in of mouse.mjs.
export async function checkMouseLook(page) {
  const { width, height } = page.viewport()
  const x = Math.floor(width / 2),
    y = Math.floor(height / 2)
  const waitForLock = (active) =>
    page.waitForFunction(
      (wanted) =>
        (document.pointerLockElement === document.querySelector('canvas')) === wanted &&
        document.querySelector('main').classList.contains('looking') === wanted,
      { timeout: 5000 },
      active,
    )
  const capture = async () => {
    await page.mouse.click(x, y)
    await waitForLock(true)
  }
  const view = () =>
    page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
      return { eye: window.readEye(), facing: window.readDirection() }
    })
  await capture()
  const start = await view()
  await page.mouse.move(x + 210, y + 80)
  const turned = await view()
  assert.ok(turned.facing[1] < start.facing[1] - 0.08 && turned.facing[2] < -0.2, 'Look without dragging')
  await page.keyboard.down('w')
  const moved = await view()
  assert.ok(moved.eye[0] < start.eye[0] && moved.eye[2] < start.eye[2], 'Walk in the new direction')
  assert.equal(moved.eye[1], start.eye[1], 'Looking up or down must not change walking height')
  assert.deepEqual(moved.facing, turned.facing, 'No automatic camera tilt while walking')
  await page.keyboard.press('Escape')
  await waitForLock(false)
  const stopped = await view()
  await page.mouse.move(x - 50, y)
  assert.deepEqual(await view(), stopped, 'Escape releases both movement and mouse look')
  await page.keyboard.up('w')
  const writes = await page.evaluate(() => {
    const main = document.querySelector('main')
    const observer = new MutationObserver(() => {})
    observer.observe(main, { attributes: true, attributeFilter: ['class'] })
    for (let i = 0; i < 100; i++) dispatchEvent(new PointerEvent('pointermove'))
    const count = observer.takeRecords().length
    observer.disconnect()
    return count
  })
  assert.equal(writes, 0, 'Moving the pointer should leave visible controls untouched')
  await page.waitForSelector('main.quiet', { timeout: 10000 })
  await page.mouse.wheel({ deltaY: -15 })
  await page.waitForSelector('main:not(.quiet)', { timeout: 3000 })
  await capture()
  await page.keyboard.press('m')
  await waitForLock(false)
  await page.waitForSelector('dialog[open] #areas')
  await page.click('#close')
  await capture()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await waitForLock(false)

  // A restricted embed can deny pointer lock even with a mouse gesture.
  await page.$eval('canvas', (canvas) => {
    canvas.requestPointerLock = () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))
  })
  await page.mouse.move(x, y)
  const free = await view()
  await page.mouse.down()
  await page.mouse.move(x + 120, y)
  await page.mouse.up()
  await waitForLock(false)
  const dragged = await view()
  assert.notDeepEqual(dragged.facing, free.facing)
  await page.mouse.move(x, y)
  assert.deepEqual(await view(), dragged)
  await page.$eval('canvas', (canvas) => delete canvas.requestPointerLock)
  // Denying pointer lock must leave both localized hint elements intact.
  await page.select('#lang', 'en')
  assert.match(await page.$eval('#tip .for-mouse', (el) => el.textContent), /Click/)
  await page.focus('#guide')
  await page.keyboard.press('Enter')
  assert.equal(await page.$$eval('#instructions dd', (entries) => entries.length), 25)
  assert.ok(await page.$$eval('#instructions dt', terms =>
    terms.some(term => term.textContent === 'Read tour aloud' && term.nextElementSibling.textContent === 'U')))
  assert.match(await page.$eval('#map-help', (el) => el.textContent), /On the map/)
  await page.select('#lang', 'de')
  assert.match(await page.$eval('#map-help', (el) => el.textContent), /Wähle auf der Karte/)
  await page.keyboard.press('Escape')
  console.log('Pointer lock, first-person walking, Escape, menu, blur and drag fallback OK')
}
