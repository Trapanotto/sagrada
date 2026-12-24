import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { circle, distantGeometry, Fabric, seed, type XYZ } from './fabric'
import type { Palette } from './atelier'

const { sin, cos, PI } = Math
const ramp = new T.BoxGeometry()
const stone = new RoundedBoxGeometry(0.991, 0.194, 0.268, 1, 0.016)
const bed = new T.CylinderGeometry(1.35, 1.37, 0.177, 40)
const gravel = new T.IcosahedronGeometry(1, 0)
function turned(section: number[][], sides = 20, span = circle) {
  return new T.LatheGeometry(
    section.map(([x, y]) => new T.Vector2(x, y)),
    sides,
    0,
    span,
  )
}
// Chamfered blocks with a thin mortar joint. The inner edge retains the earth.
const coping = turned(
  [
    [1.57, -0.068],
    [1.57, 0.139],
    [1.547, 0.171],
    [1.342, 0.171],
    [1.32, 0.155],
    [1.32, 0.051],
  ],
  5,
  circle / 16 - 0.007,
)
const mortar = new T.CylinderGeometry(1.541, 1.559, 0.18, 64)
type Garden = ReturnType<typeof import('./garden').grove>
export function planter(f: Fabric, m: Palette, g: Garden, x: number, z: number, h: number) {
  g.tree(x, z, h)
  const rng = seed(Math.floor(x * 741 + z * 567))
  f.add(m.boulder, mortar, [x, 0.042, z])
  f.add(m.litter, bed, [x, 0.054, z])
  for (let i = 0; i < 16; i++) f.add(m.granite, coping, [x, rng() * 0.009, z], [1, 1, 1], (circle * i) / 16)
  for (let i = 0; i < 49; i++) {
    const a = i * 2.39996
    const at = (r: number, y: number): XYZ => [x + r * cos(a), y, z + r * sin(a)]
    const size = 0.019 + rng() ** 3 * 0.12
    f.add(m.crag, gravel, at(0.59 + rng() * 0.53, 0.138), [size, size * 0.48, size * 0.73], a)
    if (i % 4 === 0) g.tuft(at(0.831 + rng() * 0.194, 0.324), 0.584 + rng() * 0.441, 5)
  }
}

const foot = turned([
  [0.208, -0.067],
  [0.208, 0.062],
  [0.184, 0.085],
  [0.179, 0.151],
  [0.141, 0.201],
  [0.132, 0.726],
  [0.149, 0.761],
  [0.152, 0.809],
  [0.096, 0.902],
  [0.076, 1.264],
  [0.056, 3.659],
  [0.091, 3.699],
  [0.091, 3.76],
  [0.136, 3.83],
  [0.002, 3.849],
])
const chimney = turned(
  [
    [0.116, 3.833],
    [0.241, 4.383],
    [0.198, 4.432],
  ],
  6,
)
const crown = turned(
  [
    [0.002, 4.368],
    [0.271, 4.367],
    [0.285, 4.391],
    [0.281, 4.419],
    [0.244, 4.431],
    [0.132, 4.56],
    [0.057, 4.59],
    [0.057, 4.646],
    [0.015, 4.679],
  ],
  6,
)
const scroll = new T.TorusGeometry(0.107, 0.012, 6, 17, 5.83)

/** Where the lanterns of the square burn. */
export const lanterns: XYZ[] = []
export function lantern(f: Fabric, m: Palette, x: number, z: number, yaw: number) {
  lanterns.push([x, 4.15, z])
  const base: XYZ = [x, 0, z]
  f.solid(x, z, 0.36, 0.36)
  f.add(m.iron, foot, base)
  f.add(m.lantern, chimney, base)
  f.add(m.copper, crown, base)
  for (const [y, r] of [
    [0.092, 0.195],
    [0.76, 0.157],
    [0.954, 0.102],
    [3.685, 0.098],
  ])
    f.line(m.brass, [x, y, z], [x, y + 0.03, z], r)
  for (let j = 0; j < 6; j++) {
    const a = (circle * j) / 6
    const at = (r: number, y: number): XYZ => [x + r * sin(a), y, z + r * cos(a)]
    f.line(m.iron, at(0.121, 3.82), at(0.25, 4.395), 0.017)
    f.line(m.iron, at(0.147, 0.193), at(0.131, 0.741), 0.009)
  }
  for (const s of [-1, 1]) {
    const at = (r: number, y: number): XYZ => [x + s * r * cos(yaw), y, z - s * r * sin(yaw)]
    f.add(m.iron, scroll, at(0.165, 3.48), [1, 1, 1], yaw + (s < 0 ? PI : 0))
    f.arch(m.iron, at(0.063, 3.086), at(0.27, 3.489), at(0.298, 3.391), 0.019, 6)
    f.line(m.iron, at(0.093, 3.756), at(0.235, 3.557), 0.017)
  }
  f.jewel(m.brass, [x, 4.716, z], [0.048, 0.081, 0.048])
}

// Folded plane leaves. The edge lifts off the paving while the centre rests on it.
function fallenBlade() {
  const outline = [
    [-0.04, -1.13],
    [0.039, -1.1],
    [0.048, -0.38],
    [0.75, -0.55],
    [0.49, -0.17],
    [0.998, 0.208],
    [0.35, 0.218],
    [0.23, 0.68],
    [0, 1.023],
    [-0.33, 0.415],
    [-0.28, 0.26],
    [-0.929, 0.35],
    [-0.5, -0.173],
    [-0.648, -0.546],
    [-0.029, -0.364],
  ]
  const position = [0, -0.024, -0.08],
    indices: number[] = []
  outline.forEach(([x, z], i) => {
    position.push(x, 0.023 + 0.17 * x * x + 0.121 * Math.max(z, 0), z)
    indices.push(0, ((i + 1) % outline.length) + 1, i + 1)
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
const blade = fallenBlade()
const autumn = [0x897332, 0xaf7333, 0x775039, 0xac933f].map(
  (color) => new T.MeshLambertMaterial({ color, side: T.DoubleSide }),
)
export function scatter(f: Fabric, x: number, z: number, y: number, count: number, rx: number, rz: number) {
  const rng = seed(Math.floor(x * 313 - z * 879))
  for (let i = 0; i < count; i++) {
    const a = rng() * circle,
      r = rng() ** 0.71,
      size = 0.034 + rng() * 0.057
    f.add(
      autumn[i % 4],
      blade,
      [x + cos(a) * rx * r, y + 0.0007, z + sin(a) * rz * r],
      [size * 0.875, size, size],
      rng() * circle,
    )
  }
}

// A small four-petal panot, built in one indexed mesh to instance the entire relief.
function panot(detailed = true) {
  const segments = detailed ? 16 : 8
  const profile = detailed
    ? [
        [-0.012, -0.002],
        [-0.006, 0.004],
        [0, -0.002],
      ]
    : [
        [-0.012, 0.003],
        [0, 0.003],
      ]
  const positions: number[] = [],
    uv: number[] = [],
    index: number[] = []
  for (let j = 0; j < 5; j++) {
    const a = (j * PI) / 2,
      x = j < 4 ? 0.108 * cos(a) : 0,
      z = j < 4 ? 0.108 * sin(a) : 0
    const r = j < 4 ? 0.067 : 0.04
    for (let i = 0; i <= segments; i++) {
      const b = (i * circle) / segments
      const k = positions.length / 3
      for (const [offset, height] of profile) {
        const d = r + offset
        const u = x + d * sin(b),
          v = z + d * cos(b)
        positions.push(u, height, v)
        uv.push(0.5 + u * 2, 0.5 + v * 2)
      }
      if (!i) continue
      for (let n = k; n < k + profile.length - 1; n++) {
        const a = n - profile.length
        index.push(a, a + 1, n + 1, n + 1, n, a)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return geo
}
const rosette = panot()
rosette.userData.cell = 40
rosette.userData.detail = 75
distantGeometry.set(rosette, panot(false))
const ground = 0.006
// South and west share local coordinates. Run along local X, offset along local Z.
function edging(f: Fabric, m: Palette, x: number, z: number, length: number, yaw: number, ornament: boolean) {
  const at = (u: number, y: number, d = 0): XYZ => [
    x + u * cos(yaw) + d * sin(yaw),
    y,
    z - u * sin(yaw) + d * cos(yaw),
  ]
  const rng = seed(Math.floor(x * 407 + z * 31))
  for (let j = 0; j < length; j++) {
    const u = j + 0.5 - length / 2
    f.add(m.granite, stone, at(u, -0.078 + rng() * 0.004), [1, 1, 1], yaw)
    if (!ornament) continue
    f.box(m.boulder, at(u, -0.012, 0.422), [0.994, 0.051, 0.508], yaw)
    for (const v of [-0.25, 0.25]) f.add(m.brass, rosette, at(u + v, 0.014, 0.422))
    f.box(m.copper, at(u, -0.005, 0.711), [0.996, 0.031, 0.032], yaw)
  }
}

function drain(f: Fabric, m: Palette, x: number, z: number, yaw: number) {
  f.box(m.iron, [x, -0.134, z], [0.841, 0.028, 0.392], yaw)
  for (let i = -8; i <= 8; i++)
    f.box(m.brass, [x + cos(yaw) * 0.048 * i, -0.121, z - sin(yaw) * 0.048 * i], [0.021, 0.022, 0.354], yaw)
  for (const s of [-1, 1])
    f.box(m.brass, [x + s * sin(yaw) * 0.181, -0.118, z + s * cos(yaw) * 0.181], [0.832, 0.024, 0.024], yaw)
}

export function approaches(f: Fabric, m: Palette) {
  // Non-overlapping tops. A single uninterrupted surface at the portal crosses each threshold.
  const pave = (x: number, z: number, w: number, d: number) =>
    f.box(m.pavers, [x, ground - 0.096, z], [w, 0.192, d])
  pave(-37, -60, 14, 48)
  pave(-72, -60, 40, 10.2)
  pave(-84, -51.4, 5.4, 7)
  pave(0, 9.5, 45, 19)
  pave(0, 25.75, 19.6, 13.5)
  cycleParking(f, m, -41.12, -88.4, PI / 2)
  cycleParking(f, m, 19.132, 16.671, 0)
  // Ramp tops connect the 6 mm paving datum to the carriageway at -130 mm.
  for (const x of [-45, -51]) {
    const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), x === -45 ? 0.068 : -0.068)
    f.add(m.pavers, ramp, [x, -0.136, -60], [2.018, 0.148, 6.56], q)
  }
  for (const side of [-1, 1]) {
    // A split at the garden overlook leaves a flush junction for the side path.
    if (side < 0) edging(f, m, -72, -65.1, 40, 0, true)
    else {
      edging(f, m, -66.5, -54.9, 29, PI, true)
      edging(f, m, -89.5, -54.9, 5, PI, true)
      for (const t of [-1, 1]) edging(f, m, -84 + t * 2.7, -51.4, 7, PI / 2, false)
    }
    edging(f, m, -43.756, -60 + side * 13.7, 20.4, PI / 2, true)
    edging(f, m, 1.886 * side, 16.5, 31, (side * PI) / 2, true)
    edging(f, m, 9.76 * side, 25.75, 13, PI / 2, false)
    edging(f, m, 16.2 * side, 18.954, 12, 0, false)
    for (const x of [-44.205, -51.795]) drain(f, m, x, -60 + side * 4.769, PI / 2)
    for (const x of [11.138, 20.96]) drain(f, m, side * x, 19.215, 0)
    for (const u of [0, 1, 2]) {
      const x = -59.04 - u * 11.81 + side * 0.719
      scatter(f, x, -60 + side * 3.768, ground, 39, 3.65, 0.47)
      scatter(f, side * 5.69, 12.4 + u * 7.57, ground, 36, 1.415, 2.292)
    }
    for (const [x, z, a] of [
      [-61.59, -60 + side * 3.916, 0],
      [-77.16, -60 + side * 3.861, 0],
      [side * 6.211, 16.625, PI / 2],
      [side * 8.823, 28.546, PI / 2],
    ])
      lantern(f, m, x, z, a)
  }
}

// Bent tubular cycle stands on pairs of bolted shoes. One occupied bay per cluster.
const saddle = new T.SphereGeometry(1, 14, 9)
const tyre = new T.TorusGeometry(0.318, 0.023, 8, 42)
const rim = new T.TorusGeometry(0.295, 0.009, 5, 42)
const chainRing = new T.TorusGeometry(0.089, 0.011, 6, 23)
function cycleParking(f: Fabric, m: Palette, x: number, z: number, yaw: number) {
  const pos = (u: number, h: number, d = 0): XYZ => [
    x + u * cos(yaw) + d * sin(yaw),
    h,
    z - u * sin(yaw) + d * cos(yaw),
  ]
  const pipe = (a: XYZ, b: XYZ, r: number, material: T.Material = m.iron) => f.line(material, a, b, r)
  for (const d of [-0.854, 0, 0.854]) {
    for (const s of [-1, 1]) {
      const u = s * 0.346
      f.box(m.iron, pos(u, 0.009, d), [0.114, 0.03, 0.136], yaw)
      for (const t of [-1, 1])
        pipe(pos(u, 0.022, d + t * 0.048), pos(u, 0.031, d + t * 0.048), 0.009, m.brass)
      pipe(pos(u, 0.016, d), pos(u, 0.692, d), 0.029)
      f.arch(m.iron, pos(u, 0.692, d), pos(s * 0.213, 0.814, d), pos(u, 0.814, d), 0.029, 5)
    }
    pipe(pos(-0.214, 0.814, d), pos(0.214, 0.814, d), 0.029)
  }
  const [a, , b] = pos(0, 0)
  f.solid(a, b, 1.858, 1.858)
  const at = (u: number, h: number, d = 0) => pos(u, ground + h, 0.191 + d)
  const head = at(0.364, 0.716),
    seat = at(-0.197, 0.72),
    crank = at(-0.048, 0.299)
  for (const c of [-0.49, 0.529]) {
    f.add(m.iron, tyre, at(c, 0.341), [1, 1, 1], yaw)
    f.add(m.granite, rim, at(c, 0.341), [1, 1, 1], yaw)
    pipe(at(c, 0.341, -0.091), at(c, 0.341, 0.091), 0.031)
    for (let j = 0; j < 24; j++) {
      const t = (circle * j) / 24
      pipe(
        at(c, 0.341, j % 2 ? 0.032 : -0.032),
        at(c + 0.296 * cos(t), 0.341 + 0.296 * sin(t)),
        0.0027,
        m.brass,
      )
    }
  }
  pipe(head, crank, 0.023, m.copper)
  pipe(seat, head, 0.017, m.copper)
  pipe(crank, at(-0.245, 0.858), 0.022, m.copper)
  pipe(at(0.328, 0.894), at(0.389, 0.636), 0.022)
  for (const s of [-1, 1]) {
    const rear = at(-0.49, 0.341, 0.063 * s)
    pipe(rear, crank, 0.012, m.copper)
    pipe(rear, seat, 0.013, m.copper)
    pipe(head, at(0.529, 0.341, 0.052 * s), 0.016, m.copper)
    pipe(at(0.328, 0.894), at(0.297, 0.943, 0.182 * s), 0.014, m.granite)
    pipe(at(0.297, 0.943, 0.182 * s), at(0.267, 0.942, 0.288 * s), 0.021)
    const pedal = at(-0.048 + 0.109 * s, 0.299 + 0.129 * s, 0.091 * s)
    pipe(crank, pedal, 0.011, m.brass)
    f.box(m.iron, pedal, [0.072, 0.028, 0.108], yaw)
    pipe(at(-0.49, 0.341 + s * 0.041, 0.072), at(-0.048, 0.299 + s * 0.091, 0.072), 0.006)
  }
  f.add(m.iron, chainRing, at(-0.048, 0.299, 0.072), [1, 1, 1], yaw)
  f.add(m.iron, saddle, at(-0.21, 0.871), [0.127, 0.036, 0.082], yaw)
  f.arch(m.iron, at(-0.204, 0.719), at(-0.138, 0.719), at(-0.175, 1.005, -0.502), 0.013)
}
