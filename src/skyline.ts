import type { Busts } from './busts'
import { belfry } from './belfry'
import { cypress } from './cypress'
import { pinnacle } from './pinnacles'
import { flanks } from './flanks'
import { attendant } from './attendants'
import type { Stoneworks } from './stoneworks'
import { thresholds } from './threshold'
import { sidePortal } from './portals'
import { Carving } from './carving'
import { nativity } from './nativity'
import { portal, crown } from './ornament'
import * as T from 'three'
import { circle, Fabric, seed, sweep, vec, type XYZ } from './fabric'
import type { Palette } from './atelier'

export const peaks: XYZ[] = [
  [0, 172.5, -60],
  [0, 138, -81],
]
for (const s of [-1, 1]) for (const t of [-1, 1]) peaks.push([10 * s, 135, -60 + 10 * t])
for (const u of [-13.2, -4.4, 4.4, 13.2]) {
  const h = Math.abs(u) < 6 ? 107 : 98.5
  peaks.push([u, h + 13, -4], [-26, h + 5, -60 + u], [26, h, -60 + u])
}
export function skyline(f: Fabric, m: Palette, entrance: Stoneworks, busts: Busts) {
  thresholds(f, m)
  const screen = new T.Shape()
  screen.moveTo(-15, 8)
  screen.lineTo(15, 8)
  screen.lineTo(15, 30)
  screen.lineTo(-15, 30)
  screen.closePath()
  for (const [u, h, r] of [
    [0, 18.87, 5.803],
    [-10.91, 19.213, 2.553],
    [10.91, 19.213, 2.553],
  ]) {
    const aperture = new T.Path()
    aperture.absarc(u, h, r, 0, circle, true)
    screen.holes.push(aperture)
  }
  const spandrel = new T.ExtrudeGeometry(screen, {
    depth: 1.2,
    curveSegments: 52,
    bevelEnabled: true,
    bevelSize: 0.044,
    bevelThickness: 0.045,
    bevelSegments: 3,
  })
  spandrel.translate(0, 0, -0.6)
  const enamel = [0x24796c, 0xb73925, 0xdaa949, 0xe8d8bb, 0x2d6880].map(
    (color) => new T.MeshStandardMaterial({ color, roughness: 0.23, metalness: 0.24 }),
  )
  const bell = sweep(
    new T.LineCurve3(vec(0, 0, 0), vec(0, 75, 0)),
    92,
    144,
    (v, a) => 4.24 * Math.pow(1 - 0.974 * v, 0.54) * (1 + 0.048 * Math.cos(a * 12)),
    (j, k) => j > 9 && j < 80 && j % 6 > 1 && k % 12 > 3 && k % 12 < 8,
  )
  const register = belfry(bell),
    bridge = belfry(bell, true)
  const galleryShell = bell.clone()
  const shellIndex = galleryShell.index!.array
  const faces: number[] = []
  for (let i = 0; i < shellIndex.length; i += 3) {
    const v = Math.floor(Math.min(shellIndex[i], shellIndex[i + 1], shellIndex[i + 2]) / 145) / 92
    if (v < 0.45 || v > 0.585) faces.push(shellIndex[i], shellIndex[i + 1], shellIndex[i + 2])
  }
  galleryShell.setIndex(faces)
  const shade = new T.MeshStandardMaterial({ color: 0x392b20, roughness: 1, side: T.DoubleSide })
  const band = new T.TorusGeometry(1, 0.036, 6, 48)
  const flat = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2)
  peaks.forEach(([x, H, z], i) => {
    const foot = i === 0 ? 60 : i === 1 ? 59 : i < 6 ? 45 : 30
    const width = i === 0 ? 10.4 : i === 1 ? 7.1 : i < 6 ? 6.4 : 4.34
    const h = H - foot - (i === 0 ? 17 : 9)
    const pos = (a: number, v: number, r = 1): XYZ => [
      x + Math.sin(a) * width * Math.pow(1 - v * 0.974, 0.54) * r,
      foot + v * h,
      z + Math.cos(a) * width * Math.pow(1 - v * 0.974, 0.54) * r,
    ]
    if (i >= 2 && i < 6) {
      f.box(m.blocks, [x + Math.sign(x) * 1.8, 37.6, z], [8.5, 14.5, 10.3])
      for (let j = -2; j <= 2; j++)
        f.box(m.ivory, [x + Math.sign(x) * 5.95, 37, z + j * 2], [0.63, 13.8, 0.55])
    }
    const open = Math.abs(x) === 26 && Math.abs(z + 60) < 5
    const shell = open ? galleryShell : bell
    f.add(shade, shell, [x, foot, z], [(width * 0.91) / 4.24, h / 75, (width * 0.91) / 4.24])
    f.add(m.spire, shell, [x, foot, z], [width / 4.24, h / 75, width / 4.24])
    f.add(m.honeyStone, open ? bridge : register, [x, foot, z], [width / 4.24, h / 75, width / 4.24])
    for (let j = 0; j < 12; j++) {
      const a = (j * circle) / 12
      for (let k = 0; k < 14; k++) {
        if (open && k >= 6 && k <= 8) continue
        f.line(m.ivory, pos(a, k / 14, 1.055), pos(a, (k + 1) / 14, 1.055), width * 0.041)
        if (k % 2 === 0) f.jewel(m.gold, pos(a, k / 14, 1.07), [0.18, 0.39, 0.18])
      }
    }
    for (let k = 1; k < 15; k++) {
      const v = (k * 6) / 92,
        r = width * Math.pow(1 - v * 0.974, 0.54) * 1.055
      if (open && v > 0.45 && v < 0.62) continue
      f.add(m.ivory, band, [x, foot + h * v, z], [r, r, 4], flat)
    }
    const y = foot + h
    if (i >= 6) {
      pinnacle(f, m, x, y, z, H, i)
      return
    }
    crown(f, m, x, y - 4, z, width * 0.27, i)
    f.line(m.ivory, [x, y - 2, z], [x, H - (i === 0 ? 0 : 1.3), z], i === 0 ? 1.29 : 0.87)
    if (i === 0) {
      for (const a of [0, Math.PI / 2]) f.box(m.ivory, [x, H - 6, z], [13.5, 2.4, 2.4], a)
    } else {
      for (let k = 0; k < 16; k++) {
        const a = (k * circle) / 16
        for (let j = 0; j < 9; j++) {
          const r = 1.37 + 0.46 * Math.sin(j * 0.7)
          f.jewel(
            enamel[(k + j) % 5],
            [x + r * Math.cos(a + j * 0.12), y - 0.62 + j * 0.78, z + r * Math.sin(a + j * 0.12)],
            [0.45, 0.51, 0.45],
          )
        }
      }
      if (i === 1) {
        for (let k = 0; k < 12; k++) {
          const a = (circle * k) / 12
          f.line(
            m.lamp,
            [x, H - 3.5, z],
            [x + 3.5 * Math.sin(a), H - 3.5 + 3.5 * Math.cos(a), z + Math.sin(2 * a) * 3],
            0.24,
          )
        }
      } else f.jewel(m.gold, [x, H - 1.26, z], [1.24, 1.26, 1.24])
    }
  })
  const finial = sweep(
    new T.LineCurve3(vec(0, 0, 0), vec(0, 11, 0)),
    24,
    36,
    (v, a) => (1 - v * 0.94) * 1.23 * (1 + 0.11 * Math.sin(6 * a)),
  )
  for (let i = 0; i <= 10; i++)
    for (const s of [-1, 1])
      for (const x of [7.5, 22.5]) {
        const y = x === 7.5 ? 41 : 27
        if (x === 7.5 && Math.abs(i - 8) <= 1) continue
        f.add(m.spire, finial, [s * x, y, -7.5 * i])
        for (let j = 0; j < 11; j++)
          f.jewel(
            enamel[(i + j) % 5],
            [s * x + 0.36 * Math.sin(j * 2.4), y + 10 + j * 0.14, -7.5 * i + 0.36 * Math.cos(j * 2.4)],
            [0.34, 0.42, 0.34],
          )
      }
  // Raised roof ribs and lanterns over the side aisles.
  const lantern = new T.CylinderGeometry(0.82, 1.76, 1.66, 8)
  for (const s of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const z = -3.75 - 7.5 * j
      for (const x of [11.25, 18.75]) {
        const X = s * x
        f.add(m.blocks, lantern, [X, 31.66, z])
        f.jewel(m.east, [X, 32.5, z], [0.83, 0.54, 0.83])
        for (let i = 0; i < 8; i++) {
          const a = (i * circle) / 8
          f.line(m.ivory, [X + Math.cos(a) * 3.76, 30.95, z + Math.sin(a) * 3.76], [X, 32.7, z], 0.16)
        }
      }
      f.arch(m.ivory, [s * 22.5, 30, z], [s * 7.5, 43, z], [s * 11, 31, z], 0.36)
    }
  const rng = seed(491)
  const portalBase = new T.LatheGeometry(
    [
      [0.001, -0.045],
      [0.911, -0.045],
      [0.911, 0.108],
      [0.833, 0.17],
      [0.825, 0.281],
      [0.768, 0.351],
      [0.769, 0.452],
      [0.724, 0.505],
      [0.718, 0.576],
      [0.628, 0.713],
      [0.003, 0.713],
    ].map(([r, h]) => new T.Vector2(r, h)),
    32,
  )
  const figures = Array.from({ length: 6 }, (_, i) => attendant(i, busts))
  for (const face of [-1, 0, 1]) {
    const a = (face * Math.PI) / 2
    const p = (x: number, y: number, d: number): XYZ => [
      face * (30 + d) + Math.cos(a) * x,
      y,
      face ? -60 - face * x : d,
    ]
    const masonry = face === 1 ? m.blocks : m.dressed
    f.add(masonry, spandrel, p(0, 0, 0), [1, 1, 1], a)
    for (const s of [-1, 1]) f.box(masonry, p(9.13 * s, 4, 0), [11.74, 8.01, 1.4], a, true)
    if (face !== 1) continue
    portal(f, m, p)
    entrance(f, m, p, a)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const start = p(s * (3.8 + i * 2.84), 0, 5)
        f.solid(start[0], start[2], 1.74, 1.74)
        if (!i) continue
        f.add(m.granite, portalBase, start)
        for (const y of [0.145, 0.468])
          f.line(
            m.brass,
            p(s * (3.8 + i * 2.84), y, 5),
            p(s * (3.8 + i * 2.84), y + 0.024, 5),
            y < 0.2 ? 0.866 : 0.754,
          )
      }
    }
    for (let j = -12; j <= 12; j++) {
      const x = j * 1.18
      f.add(m.spire, finial, p(x, 22, 1), [0.66, 2 - Math.abs(j) * 0.1, 0.75])
    }
    for (const x of [-9.5, 0, 9.5]) {
      if (x) f.box(m.iron, p(x, 4, 0.75), [4.5, 8, 0.33], a)
      if (x !== 0)
        for (let k = 0; k < 5; k++) {
          const w = 3.3 + k * 0.32
          f.arch(
            m.ivory,
            p(x - w, 0, 1 + k * 0.32),
            p(x + w, 0, 1 + k * 0.32),
            p(x, 18 + k * 1.6, 1 + k * 0.32),
            0.205,
            26,
          )
        }
      for (const s of [-1, 1]) {
        f.box(m.blocks, p(x + s * 3.9, 4.15, 3.4), [1.2, 8.3, 1.65], a, true)
        const size = 2.88
        const k = 2 * (1 + x / 9.5) + (s === 1 ? 1 : 0)
        const factor = size / 2.88
        f.add(m.carved, figures[k], p(x + s * 3.9, 8.3, 3.94), [factor, factor, factor], a - s * 0.239)
        f.add(m.spire, finial, p(x + s * 3.9, 11.43, 3.4), [0.84, 0.67, 0.84])
      }
      {
        f.box(m.blocks, p(x, 15.3, 1.19), [5.99, 6.79, 1.28], a)
        f.add(m.carved, x === 0 ? nativity() : sidePortal(x < 0, busts), p(x, 13.46, 3.5), [1, 1, 1], a)
        for (const side of [-1, 1]) {
          for (let k = 0; k < 9; k++) {
            const u = x + side * (0.45 + k * 0.52),
              y = 22 - k * 0.89
            f.add(m.spire, finial, p(u, y, 2.8), [0.41, 0.4 + rng() * 0.28, 0.44])
            // Root the relief in the masonry, then fan the carved leaves out from the stalk.
            f.line(m.blocks, p(u, y + 0.16, 0.28), p(u, y + 0.2, 2.89), 0.365)
            const stalk = (t: number) => p(u + side * 0.231 * Math.sin(t * 4), y + t * 2, 2.89 + t * 0.87)
            for (let j = 0; j < 9; j++) {
              const start = stalk(j / 9)
              f.line(m.bone, start, stalk((j + 1) / 9), 0.123 - (0.054 * j) / 9)
              for (const sign of [-1, 1]) {
                const size = 0.58 + rng() * 0.42
                const spin = new T.Quaternion().setFromEuler(
                  new T.Euler(0.18 + rng() * 0.58, a, sign * (0.43 + rng() * 1.04), 'YXZ'),
                )
                f.add(m.carved, foliate, start, [size, size, size], spin)
              }
            }
          }
        }
      }
    }
    cypress(f, m, p)
  }
  flanks(f, m)
}
const foliate = (() => {
  const c = new Carving()
  const leaf = (s: number, t: number): XYZ => {
    const width = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.82) * (0.177 + 0.053 * Math.sin(27 * t))
    return [
      s * width + 0.099 * t * t,
      t,
      0.204 * t +
        0.083 * Math.sin(t * Math.PI) -
        0.092 * Math.abs(s) * Math.sin(t * Math.PI) +
        0.018 * s * s * Math.cos(26 * t),
    ]
  }
  c.grid(8, 18, 1, (u, v) => leaf(2 * u - 1, v))
  c.vein([leaf(0, 0), leaf(0, 0.34), leaf(0, 0.67), leaf(0, 1)], 0.024, 0.87, 0.12, 6)
  return c.geometry()
})()
