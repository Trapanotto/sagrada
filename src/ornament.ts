import { porch } from './crust'
import { thicket } from './doors'
import { piece } from './pieces'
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
}
/** Coffered bronze doors of the two side porches. */
export function gates(f: Fabric, m: Palette, p: (x: number, y: number, z: number) => XYZ) {
  const a = Math.PI / 2
  for (const u of [-porch, porch])
    for (const wing of [-1, 1]) {
      const x = u + 0.73 * wing
      f.box(m.castBronze, p(x, 2.69, 0.93), [1.42, 5.26, 0.05], a)
      f.add(m.doorBronze, piece('gate/' + (u < 0 ? 'hope' : 'faith') + wing, () => thicket(u < 0, wing)), p(x, 0.12, 0.965), [0.66, 0.675, 1], a)
      for (const s of [-1, 1]) f.box(m.castBronze, p(x + s * 0.7, 2.69, 0.99), [0.05, 5.26, 0.1], a)
      for (const y of [0.11, 5.29]) f.box(m.castBronze, p(x, y, 0.99), [1.42, 0.07, 0.1], a)
      f.line(m.gold, p(u + 0.17 * wing, 1.02, 1.15), p(u + 0.17 * wing, 1.62, 1.15), 0.02)
      for (const y of [1.05, 1.59]) f.line(m.gold, p(u + 0.17 * wing, y, 0.98), p(u + 0.17 * wing, y, 1.15), 0.014)
    }
}
