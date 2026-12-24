import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Fabric, seed, type XYZ } from './fabric'
import type { Palette } from './atelier'

const edge = new RoundedBoxGeometry(1, 1, 1, 2, 0.085)
const cup = new T.LatheGeometry(
  [
    [0, 0],
    [0.05, 0],
    [0.061, 0.132],
    [0.053, 0.133],
    [0.047, 0.02],
    [0, 0.02],
  ].map(([x, y]) => new T.Vector2(x, y)),
  20,
)
const rim = new T.TorusGeometry(0.058, 0.0036, 5, 20)
const wick = new T.SphereGeometry(1, 10, 6)
const up = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)
const reds = [0x52110a, 0xbd2408, 0x8c1c07, 0x7d370f].map(
  (color) =>
    new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.61,
      metalness: 0.2,
      roughness: 0.18,
      side: T.DoubleSide,
    }),
)
const flame = new T.MeshBasicMaterial({ color: new T.Color(10, 4, 0.55) })
export function offerings(f: Fabric, m: Palette) {
  const rng = seed(8772)
  for (const [x, z, a] of [
    [-19.6, -11.8, 1.45],
    [19.6, -40.9, -1.45],
    [-8.6, -70.4, 0.6],
    [8.6, -70.4, -0.6],
  ]) {
    const p = (u: number, h: number, v: number): XYZ => [
      x + Math.cos(a) * u + Math.sin(a) * v,
      h,
      z - Math.sin(a) * u + Math.cos(a) * v,
    ]
    f.solid(x, z, 2.13, 1.31)
    for (const side of [-1, 1]) {
      for (const sign of [-1, 1]) {
        f.line(
          m.iron,
          p(side * 0.97, 0.064, sign * 0.34),
          p(side * 0.97, 1 - sign * 0.11, sign * 0.34),
          0.041,
        )
        f.add(m.brass, edge, p(side * 0.97, 0.063, sign * 0.34), [0.16, 0.12, 0.14], a)
        f.jewel(m.gold, p(side * 0.97, 1.04 - sign * 0.11, sign * 0.34), [0.058, 0.078, 0.058])
      }
      f.line(m.brass, p(-1, 0.26, 0.34 * side), p(1, 0.26, 0.34 * side), 0.026)
      f.arch(m.iron, p(side * 0.97, 0.18, -0.34), p(side * 0.97, 0.18, 0.34), p(side * 0.97, 1.54, 0), 0.03)
    }
    for (let j = 0; j < 5; j++) {
      const h = 0.88 + j * 0.087,
        v = 0.36 - j * 0.18
      f.add(m.iron, edge, p(0, h - 0.038, v), [2.07, 0.082, 0.18], a)
      f.line(m.gold, p(-1.04, h, v + 0.09), p(1.04, h, v + 0.09), 0.009)
      for (let k = -6; k <= 6; k++) {
        if (rng() < 0.2) continue
        const u = k * 0.151 + rng() * 0.025,
          d = v + rng() * 0.022
        f.add(reds[Math.floor(rng() * 4)], cup, p(u, h, d))
        f.add(m.gold, rim, p(u, h + 0.133, d), [1, 1, 1], up)
        const wax = h + 0.065 + rng() * 0.05
        f.line(m.ivory, p(u, h + 0.04, d), p(u, wax, d), 0.047)
        f.line(m.iron, p(u, wax, d), p(u, wax + 0.025, d), 0.003)
        if (rng() > 0.27) {
          const l = 0.024 + rng() * 0.017
          f.add(flame, wick, p(u, h + 0.145, d), [0.011, l, 0.012])
          f.add(m.lamp, wick, p(u + 0.006, h + 0.145 + l, d), [0.005, 0.012, 0.005])
        }
      }
    }
  }
}
export function pew(f: Fabric, m: Palette, x: number, z: number) {
  f.solid(x, z, 4.23, 0.63)
  // Plain oak: three boards to sit on, two to lean against, a shelf for books.
  for (const [i, d] of [-0.155, 0, 0.155].entries()) f.add(m.oak, edge, [x, 0.452 - 0.006 * i, z + d], [4.1, 0.034, 0.146])
  f.add(m.oak, edge, [x, 0.7, z + 0.245], [4.1, 0.13, 0.028])
  f.add(m.oak, edge, [x, 0.87, z + 0.27], [4.1, 0.13, 0.028])
  f.add(m.oak, edge, [x, 0.6, z + 0.36], [3.9, 0.022, 0.13])
  for (const d of [-2.03, 0, 2.03]) {
    f.add(m.oak, edge, [x + d, 0.22, z + 0.02], [0.045, 0.44, 0.46])
    f.add(m.oak, edge, [x + d, 0.68, z + 0.285], [0.045, 0.52, 0.055])
    f.add(m.iron, edge, [x + d, 0.012, z + 0.02], [0.06, 0.024, 0.5])
  }
}
