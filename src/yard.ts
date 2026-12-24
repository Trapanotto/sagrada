import * as T from 'three'
import type { Palette } from './atelier'
import { type Fabric, type XYZ, seed } from './fabric'

/**
 * The building site in front of the Glory front: mesh fencing on concrete feet,
 * site cabins, a rubble chute, steel forms for the next column drum and what
 * else lies about. The way to the door stays open between two fences.
 */
const cube = new T.BoxGeometry(1, 1, 1)
const bin = new T.CylinderGeometry(0.31, 0.235, 0.92, 18, 1, true)
const cone = new T.CylinderGeometry(0.02, 0.15, 0.62, 16)
const stripe = new T.CylinderGeometry(0.0715, 0.099, 0.13, 16, 1, true)
/** A sack: a cube that bulges and sags. */
function sack() {
  const g = new T.BoxGeometry(1, 1, 1, 8, 8, 8)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const l = Math.pow(Math.abs(2 * x) ** 5 + Math.abs(2 * y) ** 5 + Math.abs(2 * z) ** 5, 0.2) || 1
    const k = Math.max(2 * Math.abs(x), 2 * Math.abs(y), 2 * Math.abs(z)) / l
    const belly = 1 + 0.07 * Math.cos(3 * (y + 0.15)) + 0.012 * Math.sin(19 * x + 7 * y) * Math.sin(17 * z)
    p.setXYZ(i, x * k * belly, y * k, z * k * belly)
  }
  g.computeVertexNormals()
  return new T.BufferGeometry().copy(g)
}
const bag = sack()
const shell = new T.CylinderGeometry(1.1, 1.1, 1, 40, 1, true)
const hoop = new T.TorusGeometry(1.14, 0.035, 6, 40)
const level = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)

export function yard(f: Fabric, m: Palette) {
  const rand = seed(626)
  function fence(a: [number, number], b: [number, number]) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.round(length / 3.4),
      yaw = Math.atan2(a[1] - b[1], b[0] - a[0])
    const at = (t: number, y: number): XYZ => [a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t]
    for (let i = 0; i < n; i++) {
      const from = i / n + 0.012 / n,
        to = (i + 1) / n - 0.012 / n
      for (const t of [from, to]) f.line(m.galvanised, at(t, 0.1), at(t, 2.02), 0.019)
      for (const y of [0.2, 1.98]) f.line(m.galvanised, at(from, y), at(to, y), 0.017)
      for (let k = 1; k < 5; k++) f.line(m.galvanised, at(from, 0.2 + k * 0.356), at(to, 0.2 + k * 0.356), 0.0045)
      for (let k = 1; k < 20; k++) f.line(m.galvanised, at(from + ((to - from) * k) / 20, 0.2), at(from + ((to - from) * k) / 20, 1.98), 0.0032)
    }
    for (let i = 0; i <= n; i++) f.add(m.concrete, cube, at(i / n, 0.065), [0.24, 0.13, 0.7], yaw + 0.05 * (rand() - 0.5))
    f.solid((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) + 0.1, Math.abs(b[1] - a[1]) + 0.1)
  }
  for (const s of [-1, 1]) {
    fence([4.45 * s, 12.5], [26.8 * s, 12.5])
    fence([4.45 * s, 5.3], [4.45 * s, 12.5])
  }
  // Notice of the works beside the entrance.
  for (const s of [-1, 1]) {
    f.box(m.enamelWhite, [6.35 * s, 1.18, 12.56], [1.5, 1.05, 0.012])
    f.box(m.siteBlue, [6.35 * s, 1.6, 12.569], [1.5, 0.21, 0.008])
    for (let k = 0; k < 6; k++) f.box(m.slate, [6.35 * s - 0.12 + 0.05 * (k % 3), 1.38 - k * 0.1, 12.568], [1 - 0.1 * (k % 3), 0.028, 0.006])
  }

  /** Steel cabin with ribbed walls. Its long side runs along z. */
  function cabin(x: number, y: number, z: number, paint: T.Material, office: boolean, face: number) {
    const w = 2.42,
      h = 2.56,
      l = 5.9
    f.box(paint, [x, y + h / 2, z], [w - 0.09, h - 0.12, l - 0.09])
    for (const u of [-1, 1])
      for (const v of [-1, 1]) f.box(paint, [x + (u * (w - 0.14)) / 2, y + h / 2, z + (v * (l - 0.14)) / 2], [0.15, h, 0.15])
    for (const v of [-1, 1]) for (const k of [0.07, h - 0.07]) f.box(paint, [x, y + k, z + (v * (l - 0.1)) / 2], [w, 0.14, 0.12])
    for (const u of [-1, 1]) {
      for (const k of [0.07, h - 0.07]) f.box(paint, [x + (u * (w - 0.1)) / 2, y + k, z], [0.12, 0.14, l])
      for (let k = 0; k < 26; k++) {
        const at = -l / 2 + 0.24 + (k * (l - 0.48)) / 25
        if (office && u === face && Math.abs(at) < 2.2) continue
        f.box(paint, [x + u * (w / 2 - 0.045), y + h / 2, z + at], [0.035, h - 0.3, 0.1])
      }
    }
    if (!office) {
      // Two doors at the end with their locking bars.
      for (const k of [-0.86, -0.32, 0.32, 0.86]) f.line(m.galvanised, [x + k, y + 0.18, z + l / 2 - 0.015], [x + k, y + h - 0.18, z + l / 2 - 0.015], 0.018)
      f.box(m.shade, [x, y + h / 2, z + l / 2 - 0.042], [0.025, h - 0.3, 0.012])
      return
    }
    const out = x + face * (w / 2 - 0.035)
    for (const at of [-1.15, 0.55]) {
      f.box(m.enamelWhite, [out, y + 1.55, z + at], [0.06, 1.08, 1.28])
      f.box(m.pane, [out + face * 0.02, y + 1.55, z + at], [0.05, 0.94, 1.13])
      f.box(m.enamelWhite, [out + face * 0.03, y + 1.55, z + at], [0.05, 0.94, 0.05])
    }
    f.box(m.enamelWhite, [out, y + 1.1, z + 1.75], [0.05, 2.02, 0.86])
    f.box(m.galvanised, [out + face * 0.05, y + 1.05, z + 1.43], [0.07, 0.03, 0.12])
  }
  cabin(-24.35, 0.1, 8.9, m.enamelWhite, true, 1)
  cabin(-24.35, 2.68, 8.9, m.enamelWhite, true, 1)
  cabin(24.5, 0.1, 8.9, m.siteBlue, false, -1)
  for (const s of [-1, 1]) f.solid(24.4 * s, 8.9, 2.6, 6.1)
  // Stair to the upper office.
  for (const z of [6.5, 7.2]) f.line(m.galvanised, [-22.95, 0.1, z + 3.6], [-22.95, 2.72, z], 0.03)
  // Portable toilet with a white roof.
  f.box(m.siteBlue, [27.6, 1.08, 10.9], [1.08, 2.05, 1.08])
  f.box(m.enamelWhite, [27.6, 2.17, 10.9], [1.16, 0.15, 1.16])
  f.box(m.enamelWhite, [27.6, 1.05, 11.445], [0.74, 1.86, 0.03])
  f.solid(27.6, 10.9, 1.2, 1.2)

  // Rubble chute: tapered bins hang inside each other down to the skip.
  const tilt = new T.Quaternion()
  for (let k = 0; k < 25; k++) {
    const y = 2.05 + k * 0.86
    tilt.setFromEuler(new T.Euler(0.05 * Math.sin(k * 0.7), k, 0.04 * Math.cos(k * 1.3)))
    f.add(k % 6 ? m.siteYellow : m.siteBlue, bin, [-11.5 + 0.05 * Math.sin(k * 0.5), y, 2.72], [1, 1, 1], tilt.clone())
  }
  const skip: XYZ = [-10.6, 0, 3.95]
  f.box(m.siteYellow, [skip[0], 0.2, skip[2]], [2.9, 0.12, 1.6])
  for (const v of [-1, 1]) {
    f.box(m.siteYellow, [skip[0], 0.72, skip[2] + v * 0.8], [3.2, 1.05, 0.05])
    f.box(m.siteYellow, [skip[0] + v * 1.58, 0.72, skip[2]], [0.05, 1.05, 1.6])
    f.box(m.siteYellow, [skip[0], 1.24, skip[2] + v * 0.83], [3.3, 0.09, 0.09])
    for (let k = -2; k < 3; k++) f.box(m.siteYellow, [skip[0] + k * 0.66, 0.72, skip[2] + v * 0.845], [0.07, 1.0, 0.05])
  }
  for (let k = 0; k < 34; k++) {
    const u = rand() * 2 - 1,
      v = rand() * 2 - 1,
      size = 0.12 + 0.26 * rand()
    f.box(k % 4 ? m.palestone : m.concrete, [skip[0] + u * 1.35, 0.86 + 0.26 * (1 - u * u) * rand(), skip[2] + v * 0.6], [size * 1.4, size, size], rand() * 3)
  }
  f.solid(skip[0], skip[2], 3.3, 1.8)

  // Two half shells of steel wait around the lowest column for the next cast.
  f.add(m.craneOrange, shell, [13.6, 1.5, 8.4], [1, 2.2, 1])
  for (const y of [0.5, 1.05, 1.6, 2.15, 2.58]) f.add(m.craneOrange, hoop, [13.6, y, 8.4], [1, 1, 1], level)
  for (const s of [-1, 1])
    for (const v of [-0.06, 0.06]) f.box(m.craneOrange, [13.6 + s * 1.17, 1.5, 8.4 + v], [0.17, 2.2, 0.025])

  // Reinforcing bars on sleepers, and cages tied for the drums.
  for (const x of [18, 19.8, 21.4]) f.box(m.timber, [x, 0.06, 5.75], [0.12, 0.12, 1])
  for (let k = 0; k < 42; k++) {
    const z = 5.38 + 0.74 * rand(),
      y = 0.14 + 0.13 * rand()
    f.line(m.rebar, [17.3 + 0.3 * rand(), y, z], [22 + 0.25 * rand(), y + 0.02, z + 0.06 * rand()], 0.011)
  }
  f.solid(19.7, 5.75, 4.8, 0.9)
  // Sand in white bags on a pallet, and gravel in big sacks.
  for (const [x, z] of [[-16.6, 9.6], [-16.75, 11], [17.1, 10.9]]) {
    f.box(m.timber, [x, 0.07, z], [1.1, 0.13, 1.1])
    f.add(m.tarpaulin, bag, [x, 0.6, z], [1.02, 0.95, 1.02], rand())
    f.add(m.concrete, bag, [x, 1.0, z], [0.82, 0.24, 0.82], 0)
    for (const u of [-1, 1]) for (const v of [-1, 1]) f.line(m.siteBlue, [x + u * 0.33, 1.02, z + v * 0.33], [x + u * 0.2, 1.34, z + v * 0.16], 0.014)
    f.solid(x, z, 1.2, 1.2)
  }
  // A stack of scaffold planks under a tarpaulin.
  for (let k = 0; k < 7; k++) f.box(m.timber, [10.1, 0.14 + 0.055 * k, 10.7], [2.3, 0.045, 0.94], 0.012 * (rand() - 0.5))
  f.solid(10.1, 10.7, 2.4, 1)
  for (const [x, z] of [[-4.95, 12.95], [4.95, 12.95], [-4.9, 5.0], [4.9, 5.0]]) {
    f.box(m.slate, [x, 0.018, z], [0.36, 0.035, 0.36])
    f.add(m.siteRed, cone, [x, 0.34, z])
    f.add(m.enamelWhite, stripe, [x, 0.35, z])
  }
}
