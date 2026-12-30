import * as T from 'three'
import { circle, Fabric, seed, vec, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { visitors } from './visitors'
import { scatter } from './precinct'
const { sin, cos, PI } = Math
const bed = new T.CylinderGeometry(1.357, 1.419, 0.083, 36)
const inlay = new T.OctahedronGeometry(1)
const arc = new T.TorusGeometry(1, 0.034, 5, 48)
const flat = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), -PI / 2)
const post = new T.LatheGeometry(
  [
    [0.132, 0],
    [0.134, 0.066],
    [0.12, 0.087],
    [0.105, 0.116],
    [0.085, 0.643],
    [0.098, 0.678],
    [0.087, 0.706],
    [0.084, 0.817],
    [0.11, 0.84],
    [0.108, 0.869],
    [0.075, 0.911],
    [0.009, 0.937],
  ].map(([x, y]) => new T.Vector2(x, y)),
  18,
)
const benchEnd = new T.TorusGeometry(0.256, 0.036, 8, 28)
const seedPod = new T.IcosahedronGeometry(1, 0)
type Garden = ReturnType<typeof import('./garden').grove>

function tileFinish(m: Palette) {
  const paving = new T.MeshStandardMaterial({
    map: m.paving.map,
    roughnessMap: m.paving.roughnessMap,
    normalMap: m.ivory.normalMap,
    color: new T.Color(0.9, 0.83, 0.735),
    normalScale: new T.Vector2(0.64, 0.64),
    roughness: 0.876,
  })
  paving.name = 'plaza'
  return paving
}

function treeBed(f: Fabric, m: Palette, g: Garden, x: number, z: number, h: number, rng: () => number) {
  g.tree(x, z, h, true)
  f.add(m.iron, bed, [x, 0.002, z])
  for (const [i, r] of [1.389, 1.287, 1.199, 0.459, 0.507].entries())
    f.add(i === 0 ? m.granite : m.brass, arc, [x, 0.056, z], [r, r, 1.24], flat)
  for (let i = 0; i < 46; i++) {
    const a = (i * circle) / 46
    const pos = (r: number): XYZ => [x + r * sin(a), 0.059, z + r * cos(a)]
    f.line(i % 3 === 0 ? m.brass : m.iron, pos(0.479), pos(1.269), 0.029)
    f.add(m.brass, seedPod, pos(1.224), [0.044, 0.035, 0.044], a)
    if (i % 3 === 0) g.tuft(pos(0.719 + rng() * 0.481), 0.436 + rng() * 0.514, 6)
  }
}

export function bench(f: Fabric, m: Palette, x: number, z: number, s: number) {
  f.solid(x, z, 2.55, 0.778)
  for (let i = 0; i < 7; i++) {
    f.box(m.timber, [x, 0.483, z + s * (i - 3) * 0.086], [2.559, 0.056, 0.074])
    if (i > 3)
      f.box(m.timber, [x, 0.641 + (i - 4) * 0.123, z + s * (0.317 + (i - 4) * 0.026)], [2.558, 0.107, 0.048])
  }
  for (const u of [-1, 1]) {
    const q = x + u * 1.08
    for (const t of [-1, 1]) f.line(m.iron, [q, -0.065, z + 0.264 * t], [q, 0.455, z + 0.146 * t], 0.043)
    f.line(m.iron, [q, 0.416, z - 0.29], [q, 0.416, z + 0.29], 0.044)
    f.line(m.iron, [q, 0.408, z + s * 0.248], [q, 0.962, z + s * 0.418], 0.038)
    f.add(m.iron, benchEnd, [q, 0.487, z + 0.026 * s], [1, 1, 1], PI / 2)
    for (let j = 0; j < 3; j++)
      f.add(m.brass, seedPod, [q, 0.641 + j * 0.123, z + s * (0.29 + j * 0.026)], [0.017, 0.017, 0.009])
  }
}

export function* buildForecourt(f: Fabric, m: Palette, g: Garden) {
  visitors(f)
  yield
  const rng = seed(2915)
  // One continuous level route crosses the square to the open door.
  f.box(tileFinish(m), [49.8, -0.068, -60], [39.6, 0.13, 34])
  for (const s of [-1, 1]) {
    treeBed(f, m, g, 55.64, -60 + s * 7.99, s === 1 ? 11.916 : 12.714, rng)
    yield
    treeBed(f, m, g, 59.37, -60 + s * 13.64, 13.91, rng)
    yield
    treeBed(f, m, g, 47.121, -60 + s * 11.49, 9.521, rng)
    yield
    bench(f, m, 55.241, -60 + s * 5.712, s)
    bench(f, m, 47.216, -60 + s * 8.954, s)
    // Slatted litter basket beside the bench, with a recessed liner and rolled rim.
    const bx = 53.32, bz = -60 + s * 5.712
    f.solid(bx, bz, 0.52, 0.52)
    f.line(m.iron, [bx, 0, bz], [bx, 0.72, bz], 0.212)
    for (const y of [0.122, 0.77]) f.add(m.iron, arc, [bx, y, bz], [0.251, 0.251, 0.48], flat)
    for (let i = 0; i < 18; i++) {
      const a = circle * i / 18
      f.box(m.timber, [bx + 0.234 * sin(a), 0.438, bz + 0.234 * cos(a)], [0.067, 0.688, 0.025], a)
    }
    for (const x of [43.43, 50.413, 58.123]) {
      const z = -60 + s * (x < 45 ? 3.237 : 3.751)
      f.add(m.iron, post, [x, -0.007, z])
      f.solid(x, z, 0.226, 0.226)
      for (const y of [0.129, 0.684, 0.819])
        f.line(m.brass, [x, y, z], [x, y + 0.023, z], y === 0.129 ? 0.113 : 0.095)
    }
    for (let j = 0; j < 18; j++) {
      const x = 31.107 + j * 2.09
      for (const v of [2.21, 2.563]) f.box(m.granite, [x, 0.002, -60 + s * v], [2.073, 0.012, 0.056])
      f.add(m.brass, inlay, [x, 0.001, -60 + 2.387 * s], [0.167, 0.011, 0.092])
    }
    // Borders lead past the bronze threshold into the crossing.
    for (let j = 0; j < 26; j++) {
      const x = 5.589 + 0.962 * j
      const z = -60 + 1.808 * s
      f.box(m.iron, [x, 0.003, z], [0.957, 0.006, 0.244])
      for (const edge of [-1, 1]) f.box(m.gold, [x, 0.008, z + edge * 0.134], [0.961, 0.004, 0.023])
      f.add(m.gold, inlay, [x, 0.008, z], [0.286, 0.004, 0.075])
      f.add(m.brass, inlay, [x + 0.481, 0.008, z], [0.072, 0.004, 0.057])
    }
  }
  // A recessed rosette in the paving on either side of the doors.
  for (const [x, r] of [
    [25, 1.254],
    [38.42, 1.856],
  ]) {
    for (const v of [0.177, 0.859, 0.929, 1])
      f.add(v === 0.859 ? m.brass : m.iron, arc, [x, 0.001, -60], [r * v, r * v, 0.234], flat)
    for (let j = 0; j < 16; j++) {
      const a = (circle * j) / 16
      f.add(
        j % 2 ? m.gold : m.brass,
        inlay,
        [x + 0.514 * r * sin(a), 0.001, -60 + 0.514 * r * cos(a)],
        [r * 0.079, 0.009, r * 0.361],
        a,
      )
    }
  }
  for (const x of [30.162, 30.371, 30.473, 31.007]) {
    f.box(m.brass, [x, 0.005, -60], [0.067, 0.024, 5.794])
    for (let j = -14; j <= 14; j++) f.add(m.gold, seedPod, [x, 0.02, -60 + j * 0.183], [0.012, 0.004, 0.012])
  }
  // Wind gathers the leaves along the outer rows, mostly clear of foot traffic.
  for (const s of [-1, 1]) {
    scatter(f, 55.64, -60 + s * 7.99, -0.003, 95, 5.846, 4.79)
    scatter(f, 47.12, -60 + s * 11.49, -0.003, 84, 5.14, 4.82)
    scatter(f, 59.37, -60 + s * 13.64, -0.003, 61, 3.94, 3.21)
  }
}
