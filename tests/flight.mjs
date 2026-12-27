import assert from 'node:assert/strict'

// Observe the view actually sent to WebGL, without a debug API in the visit.
export function watchCamera() {
  const prototype = WebGL2RenderingContext.prototype
  const original = prototype.getUniformLocation
  const views = new Map()
  let current
  const use = prototype.useProgram
  prototype.useProgram = function (program) {
    if (views.has(program)) current = program
    return use.call(this, program)
  }
  prototype.getUniformLocation = function (program, name) {
    const loc = original.call(this, program, name)
    // Sky, dust and fog also have an eye uniform, but no surface texture. They are
    // skipped high above the church, leaving their last indoor view cached.
    // Surfaces are split over several programs. Read whichever drew last.
    if (loc && name === 'eye' && original.call(this, program, 'vp') && original.call(this, program, 'surface')) {
      const vp = original.call(this, program, 'vp')
      views.set(program, () => [Array.from(this.getUniform(program, loc)), this.getUniform(program, vp)])
      current ??= program
      window.readEye = () => views.get(current)()[0]
      window.readFov = () => {
        const matrix = views.get(current)()[1]
        return Math.atan(1 / Math.hypot(matrix[1], matrix[5], matrix[9])) * 360 / Math.PI
      }
      window.readDirection = () => {
        const matrix = views.get(current)()[1]
        return [matrix[3], matrix[7], matrix[11]]
      }
    }
    return loc
  }
}

export async function checkFlight(page) {
  const eye = () =>
    page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
      return window.readEye()
    })
  const move = async (key) => {
    await page.keyboard.down(key)
    await eye()
    await page.keyboard.up(key)
    // The camera moves on until the release arrives. Read where it stopped.
    return (await eye())[1]
  }
  const [, ground] = await eye()
  const high = await move('Space')
  assert.ok(high > ground, 'Space must raise the camera')
  const low = await move('ControlLeft')
  assert.ok(low < high, 'Left Ctrl must lower the camera')
  const up = await move('Space')
  assert.ok(up > low)
  const [x, , z] = await eye()
  await page.keyboard.down('ControlRight')
  await page.keyboard.down('ArrowUp')
  const [a, b, c] = await eye()
  await page.keyboard.up('ArrowUp')
  await page.keyboard.up('ControlRight')
  assert.ok(b < up && Math.hypot(a - x, c - z) > 0, 'Right Ctrl and forward must work together')
  assert.equal((await eye())[1], (await eye())[1], 'Climbing must stop on key release')
  await page.focus('#guide')
  await page.keyboard.press('Space')
  assert.ok(await page.$eval('dialog', (d) => d.open))
  await page.keyboard.press('Escape')
  await page.focus('canvas')
  console.log('Flight: Space, both Ctrl keys, diagonal descent, key release and keyboard focus OK')
}
