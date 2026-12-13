import assert from 'node:assert/strict'

// Observe the view actually sent to WebGL, without a debug API in the visit.
export function watchCamera() {
  const prototype = WebGL2RenderingContext.prototype
  const original = prototype.getUniformLocation
  prototype.getUniformLocation = function (program, name) {
    const loc = original.call(this, program, name)
    // Sky, dust and fog also have an eye uniform. The last two passes are
    // skipped high above the church, leaving their last indoor view cached.
    if (loc && name === 'eye' && original.call(this, program, 'roofDepth')) {
      window.readEye = () => Array.from(this.getUniform(program, loc))
      const vp = original.call(this, program, 'vp')
      window.readDirection = () => {
        const matrix = this.getUniform(program, vp)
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
    const point = await eye()
    await page.keyboard.up(key)
    return point[1]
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
