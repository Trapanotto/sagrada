import type { Fabric, XYZ } from './fabric'
import type { Palette } from './atelier'

// A diagram of the later footprint, not a reconstruction of Villar's original design.
// No collisions: this layer exists only in the aerial history viewer.
export function constructionPlan(f: Fabric, m: Palette) {
  // The full model uses the transept walls to carry each belfry. Earlier views
  // expose their back faces, so fill the missing supports until the nave appears.
  for (const sign of [-1, 1]) {
    f.atStage(sign === 1 ? 'eastBase' : 'westBase', () => {
      const x = 26 * sign
      for (const u of [-15, -7.5, 7.5, 15]) {
        const h = Math.abs(u) > 10 ? 30.3 : 26
        f.box(m.quarry, [x, h / 2, -60 + u], [7.5, h, 6.7])
        f.box(m.ivory, [x, h - 0.31, -60 + u], [8, 0.68, 7.3])
        f.box(m.quarry, [x, 0.72, -60 + u], [8.1, 1.44, 7.38])
      }
      f.box(m.quarry, [x, 21.7, -60], [7, 8, 30])
    })
  }
  f.atStage('plan', () => {
    const line = (a: XYZ, b: XYZ) => f.line(m.brass, a, b, 0.22)
    for (const side of [-1, 1]) {
      const outline = [
        [0, 0],
        [22.5, 0],
        [22.5, -45],
        [30, -45],
        [30, -75],
        [15, -75],
      ]
      for (let i = 1; i < outline.length; i++) {
        const [x, z] = outline[i - 1],
          [u, v] = outline[i]
        line([side * x, 0.23, z], [side * u, 0.23, v])
      }
      for (const x of [7.5, 15]) {
        for (let z = -7.5; z >= -67.5; z -= 7.5) {
          f.box(m.ivory, [side * x, 0.2, z], [1.65, 0.42, 1.65])
        }
      }
    }
    const apse = (i: number): XYZ => [
      15 * Math.cos((i * Math.PI) / 14),
      0.23,
      -75 - 15 * Math.sin((i * Math.PI) / 14),
    ]
    for (let i = 0; i < 14; i++) line(apse(i), apse(i + 1))
    for (const x of [-7.5, 7.5]) line([x, 0.23, 0], [x, 0.23, -75])
    for (const z of [-52.5, -67.5]) line([-30, 0.23, z], [30, 0.23, z])
  })
}
