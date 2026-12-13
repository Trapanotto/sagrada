import * as T from 'three'
import type { Palette } from './atelier'
import { Fabric, circle, vec, sweep, type XYZ } from './fabric'

const facet = new T.OctahedronGeometry(1)
const bead = new T.IcosahedronGeometry(1, 0)
const trim = new T.TorusGeometry(1, 0.031, 5, 32)
const flat = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2)
const ceramic = [0x166987, 0x397f61, 0xffc350, 0xad3720, 0xe8ede1].map(
  (color) => new T.MeshStandardMaterial({ color, metalness: 0.14, roughness: 0.22 }),
)
const rib = sweep(
  new T.QuadraticBezierCurve3(vec(0.72, 3.83, 0), vec(1, 1.4, 0), vec(3.75, 0.11, 0)),
  11,
  7,
  (v, a) => (0.073 + 0.046 * v) * (1 + 0.2 * Math.cos(a * 3)),
)
const leaf = sweep(
  new T.QuadraticBezierCurve3(vec(0, 0, 0), vec(0.12, 0.5, 0), vec(0, 1, 0)),
  8,
  6,
  (v) => 0.011 + 0.15 * Math.sin(v * Math.PI),
)
export function vaultDetail(f: Fabric, m: Palette, x: number, h: number, z: number) {
  const y = h - 4.1
  for (let k = 0; k < 16; k++) {
    const a = (k * circle) / 16,
      length = 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))
    f.add(m.bone, rib, [x, y - 0.09, z], [length, 1, 1], a)
    const p = (r: number, height: number): XYZ => [x + r * Math.cos(a), height, z - r * Math.sin(a)]
    f.add(k % 2 ? m.gold : m.ivory, facet, p(1.33, h - 2.01), [0.14, 0.35, 0.14], a)
    f.line(m.gold, p(0.52, h - 1.06), p(1.4, h - 2.03), 0.027)
    if (k % 2 === 0) f.add(m.lamp, bead, p(1.45, h - 2.15), [0.085, 0.12, 0.085])
  }
  for (const [r, t] of [
    [0.73, 1.1],
    [0.93, 1.38],
    [1.5, 2.17],
  ])
    f.add(m.gold, trim, [x, h - t, z], [r, r, 1.65], flat)
}
export function collar(f: Fabric, m: Palette, x: number, h: number, z: number, r: number) {
  for (const [height, scale] of [
    [0.046, 1.28],
    [0.29, 1.225],
    [0.56, 1.15],
    [h - 1.36, 0.96],
    [h - 0.82, 1.14],
    [h + 0.92, 1.12],
  ]) {
    f.add(m.gold, trim, [x, height, z], [r * scale, r * scale, 1.23], flat)
  }
  for (let i = 0; i < 20; i++) {
    const a = (circle * i) / 20
    const p = (d: number, y: number): XYZ => [x + r * d * Math.cos(a), y, z - r * d * Math.sin(a)]
    f.add(m.bone, leaf, p(0.87, h - 2.52), [r, 1.54, 0.79], a)

    f.add(m.gold, bead, p(1.115, h - 0.84), [0.065, 0.081, 0.065])
  }
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2
    const p = (u: number, v: number, d: number): XYZ => [
      x + r * (Math.sin(a) * d + Math.cos(a) * u),
      h + v * r,
      z + r * (Math.cos(a) * d - Math.sin(a) * u),
    ]
    f.add(ceramic[x < 0 ? 3 : 0], medal, p(0, 0, 1.34), [0.42 * r, 0.61 * r, 0.068], a)
    f.add(m.gold, trim, p(0, 0, 1.37), [0.44 * r, 0.64 * r, 1.1], a)
    for (let k = 0; k < 8; k++) {
      const t = (k * circle) / 8
      f.line(m.gold, p(0, 0, 1.438), p(0.36 * Math.cos(t), 0.54 * Math.sin(t), 1.397), 0.022)
      f.add(m.lamp, bead, p(0.315 * Math.cos(t), 0.48 * Math.sin(t), 1.416), [0.043, 0.062, 0.043])
    }
    f.add(m.lamp, bead, p(0, 0, 1.45), [0.12, 0.16, 0.12])
  }
}
const medal = new T.SphereGeometry(1, 16, 10)
export function sanctuary(f: Fabric, m: Palette) {
  // A radial stone and bronze inlay keeps the crossing legible from the gallery.
  for (const r of [3.75, 3.9, 4.12, 4.2, 5.2, 5.31]) {
    for (let k = 0; k < 96; k++) {
      const a = (k * circle) / 96
      f.box(
        r === 4.12 ? m.gold : m.iron,
        [r * Math.sin(a), 0.007, -60 + r * Math.cos(a)],
        [(r * circle) / 96 + 0.005, 0.004, 0.036],
        a,
      )
    }
  }
  for (let k = 0; k < 48; k++) {
    const a = (k * circle) / 48
    f.add(
      k % 2 ? m.gold : m.iron,
      facet,
      [4.7 * Math.sin(a), 0.01, -60 + 4.7 * Math.cos(a)],
      [0.13, 0.003, 0.46],
      a,
    )
  }
  for (let i = 0; i < 66; i++)
    for (const s of [-1, 1]) {
      const z = -i * 0.75 - 1
      f.add(m.gold, facet, [2.44 * s, 0.008, z], [0.077, 0.003, 0.26])
    }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 22; j++) {
      const z = -8 - 1.6 * j
      for (const x of [5.1, 10.55]) {
        if (s < 0 && x === 5.1 && j < 4) continue
        for (let i = -3; i <= 3; i++) {
          f.box(m.timber, [s * x + 0.55 * i, 0.8, z + 0.285], [0.46, 0.266, 0.041])
          f.add(m.gold, bead, [s * x + 0.55 * i, 0.809, z + 0.311], [0.024, 0.024, 0.016])
        }
        for (const d of [-2, 2]) {
          f.line(m.timber, [s * x + d, 0.78, z - 0.3], [s * x + d, 0.78, z + 0.26], 0.083)
          f.add(m.timber, medal, [s * x + d, 0.78, z - 0.29], [0.082, 0.11, 0.1])
        }
      }
    }
  }
  // Three-dimensional fretwork beneath the heptagonal baldachin.
  for (let j = 0; j < 7; j++) {
    const a = (j * circle) / 7
    const p = (t: number, h: number, r: number): XYZ => [r * Math.cos(t), h, -72 + r * Math.sin(t)]
    f.arch(m.gold, p(a, 7.48, 4.26), p(a + circle / 7, 7.48, 4.26), p(a + circle / 14, 5.46, 4.87), 0.053)
    for (let k = 0; k < 17; k++) {
      const t = a + (k * circle) / 119,
        h = 7.29 - 0.32 * Math.sin((Math.PI * k) / 17)
      f.add(m.gold, leaf, p(t, h, 4.26), [0.58, 0.48, 0.78], -t)
      f.add(ceramic[3], bead, p(t, h, 4.27), [0.074, 0.106, 0.074])
    }
  }
}
export function portal(f: Fabric, m: Palette, p: (x: number, y: number, z: number) => XYZ) {
  const a = Math.PI / 2
  for (const u of [-9.5, 9.5]) {
    for (let j = 0; j < 11; j++) {
      for (let i = 0; i < 6; i++) {
        const x = u + (i - 2.5) * 0.69,
          y = 0.47 + j * 0.67
        f.box(m.gold, p(x, y, 0.93), [0.57, 0.56, 0.056], a)
        f.box(m.iron, p(x, y, 0.967), [0.5, 0.48, 0.045], a)
        f.add(m.gold, leaf, p(x, y - 0.19, 1.014), [0.73, 0.38, 0.71], a + (i % 2 ? 0 : Math.PI))
      }
    }
  }
  for (const x of [-9.5, 0, 9.5]) {
    for (const s of [-1, 1]) {
      const u = x + 3.9 * s
      for (const v of [-0.46, -0.24, 0, 0.24, 0.46])
        f.line(m.ivory, p(u + v, 0.07, 4.22), p(u + v, 8.36, 4.22), 0.094)
      for (const y of [0.31, 0.57, 7.8, 8.12, 8.37, 11.47])
        f.box(m.ivory, p(u, y, 3.38), [1.63, 0.19, 2.01], a)
      for (let k = 0; k < 7; k++) f.add(m.bone, leaf, p(u + (k - 3) * 0.188, 7.2, 4.3), [0.8, 0.7, 0.89], a)
    }
    for (let k = 0; k < 39; k++) {
      const t = k / 38,
        u = x + (2 * t - 1) * 4.56,
        y = 51 * t * (1 - t)
      f.add(m.ivory, bead, p(u, y, 2.48), [0.22, 0.28, 0.26], a)
      f.add(m.gold, facet, p(u, y, 2.73), [0.091, 0.115, 0.088], a)
    }
  }
}
export function crown(f: Fabric, m: Palette, x: number, y: number, z: number, r: number, index: number) {
  for (let i = 0; i < 48; i++) {
    const a = (i * circle) / 48
    const p = (radius: number, v: number): XYZ => [x + radius * Math.sin(a), y + v, z + radius * Math.cos(a)]
    f.line(m.ivory, p(r * 0.95, 0), p(r + 1.01, 1.35), 0.103)
    f.line(m.gold, p(r + 1.01, 1.35), p(r + 1.01, 2.63), 0.039)
    f.add(m.gold, bead, p(r + 1.01, 2.63), [0.085, 0.1, 0.085])
  }
  for (const v of [1.3, 1.49, 2.62]) f.add(m.ivory, trim, [x, y + v, z], [r + 1.01, r + 1.01, 2.2], flat)
  if (index === 0) return
  for (let k = 0; k < 32; k++) {
    const a = (k * circle) / 32
    for (let i = 0; i < 8; i++) {
      const rr = 1.645 + 0.18 * Math.cos(i * 0.59)
      f.add(
        ceramic[(i + Math.floor(k / 4)) % 5],
        facet,
        [x + Math.sin(a) * rr, y + 5 + i * 0.38, z + Math.cos(a) * rr],
        [0.18, 0.36, 0.32],
        a,
      )
    }
  }
}
