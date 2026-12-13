import * as T from 'three'
import { distantGeometry, seed } from './fabric'

// Tie every reveal to the same four-by-four opening as the fluted shell.
// The base curve is not circular. Interpolating its actual vertices also
// registers the arches with the inner shadow shell and the bridge cut.
export function belfry(shell: T.BufferGeometry, gallery = false) {
  const grid = shell.getAttribute('position')
  const rng = seed(7719)
  const xyz: number[] = [],
    rgb: number[] = [],
    indices: number[] = [],
    low: number[] = []
  function row(start: number, k: number, r: number) {
    const a = (start + r) * 145 + k
    return new T.Vector3().fromBufferAttribute(grid, a)
  }
  for (let tier = 2; tier < 13; tier++) {
    const start = 6 * tier + 2
    if (gallery && start <= 53 && start + 4 >= 45) continue
    for (let division = 0; division < 12; division++) {
      const k = 12 * division + 4
      const body = 0.81 + 0.196 * rng()
      // One loop runs up the left jamb, over a parabolic hood and
      // down into a splayed sill. Root the outside edge inside the shell.
      function loop(expand: number, push: number, curve: number, tone: number) {
        const base = xyz.length / 3
        for (let j = 0; j < 16; j++) {
          const side = Math.floor(j / 4),
            step = j % 4
          const x = [0, step, 4, 4 - step][side],
            y = [step, 4, 4 - step, 0][side]
          const v = row(start, k + x, y)
          const center = row(start, k + 2, y)
          const b = 1 - Math.pow((x - 2) * 0.5, 2)
          const lift = y === 4 ? 0.53 * b - 0.15 : y === 0 ? -0.125 * b : 0
          const p = v
            .clone()
            .sub(center)
            .multiplyScalar(1 + expand)
            .add(center)
          p.y += (y - 2) * 0.231 * expand + curve * lift
          const len = Math.hypot(p.x, p.z)
          const key = y === 4 && x === 2
          const d = push * (key && push > 0 ? 1.21 : 1)
          const scale = 1 + d / len
          xyz.push(p.x * scale, p.y, p.z * scale)
          const t = tone * body * (key ? 1.13 : 1)
          rgb.push(t, t * 0.985, t * 0.939)
        }
        return base
      }
      const a = loop(0, -row(start, k, 0).setY(0).length() * 0.099, 0, 0.408)
      const b = loop(-0.112, 0.015, 0.41, 0.68)
      const c = loop(-0.061, 0.129, 0.741, 1)
      const d = loop(0.073, 0.16, 0.926, 1.112)
      const e = loop(0.274, 0.046, 1, 0.906)
      const f = loop(0.349, -0.059, 1, 0.728)
      function stitch(target: number[], p: number, q: number, skip = 1) {
        for (let j = 0; j < 16; j += skip) {
          const next = (j + skip) % 16
          target.push(p + j, p + next, q + j, q + j, p + next, q + next)
        }
      }
      for (const [p, q] of [
        [a, b],
        [b, c],
        [c, d],
        [d, e],
        [e, f],
      ])
        stitch(indices, p, q)
      stitch(low, a, c, 2)
      stitch(low, c, f, 2)
    }
  }
  const g = new T.BufferGeometry()
  g.name = 'Glockenstube / ' + (gallery ? 'Brücke' : 'Schallöffnungen')
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.userData.detail = 18
  const far = new T.BufferGeometry()
  far.name = g.name
  for (const [name, value] of Object.entries(g.attributes)) far.setAttribute(name, value)
  far.setIndex(low)
  distantGeometry.set(g, far)
  return g
}
