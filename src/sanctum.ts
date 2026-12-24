import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { circle, seed, type Fabric, type XYZ } from './fabric'
import { Chisel } from './chisel'
import type { Palette } from './atelier'
import { consoleCase } from './organ/console'

const { sin, cos, PI, abs, max } = Math
const middle = -72
const tin = new T.MeshStandardMaterial({ name: 'tin', color: 0xd3cfc6, metalness: 0.86, roughness: 0.3 })
const mouth = new T.MeshStandardMaterial({ color: 0x15120f, roughness: 0.9 })
const parchment = new T.MeshStandardMaterial({ color: 0xc9ab7c, emissive: 0x2a1b0c, side: T.DoubleSide, roughness: 0.62 })
const straw = new T.MeshStandardMaterial({ color: 0xc99a45, metalness: 0.35, roughness: 0.46 })
const vine = new T.MeshStandardMaterial({ color: 0x9a7038, metalness: 0.6, roughness: 0.42, side: T.DoubleSide })
const grape = new T.MeshStandardMaterial({ color: 0x5b1230, emissive: 0x2a0512, metalness: 0.1, roughness: 0.12 })

/** Radius of a heptagon with softened corners. */
function seven(a: number) {
  const s = circle / 7,
    t = ((a % s) + s) % s - s / 2
  return cos(PI / 7) / cos(t) * 0.86 + 0.14
}
/** Height of the two steps that carry the altar. */
const dais = 0.3
const round = (a: number, r: number, y: number): XYZ => [r * seven(a) * cos(a), y, middle + r * seven(a) * sin(a)]

/** The altar: a single block of Iranian porphyry, only its table is dressed flat. */
function block(f: Fabric, m: Palette) {
  const c = new Chisel(),
    rng = seed(1907)
  const W = 1.36, D = 0.52
  const rings: XYZ[][] = []
  const chip = Array.from({ length: 28 }, () => rng())
  for (let j = 0; j <= 6; j++) {
    const t = j / 6
    rings.push(
      Array.from({ length: 28 }, (_, k): XYZ => {
        const a = (circle * k) / 28
        const n = 9
        const r = (abs(cos(a)) ** n + abs(sin(a)) ** n) ** (-1 / n)
        const rough = j === 6 ? 0 : 0.035 * (chip[k] - 0.5) + 0.03 * (rng() - 0.5)
        const waist = 1 - 0.035 * sin(PI * t)
        return [W * r * cos(a) * waist * (1 + rough), 0.94 * t, middle + D * r * sin(a) * waist * (1 + 1.6 * rough)]
      }),
    )
  }
  c.loft(rings, 0.92)
  f.add(m.porphyry, c.stone.geometry('Altar / Porphyr', 40), [0, dais, 0])
  f.solid(0, middle, 4.7, 2.1)
  f.box(m.bone, [0, dais / 4, middle], [4.7, dais / 2, 2.1])
  f.box(m.bone, [0, dais * 0.75, middle], [4.06, dais / 2, 1.62])
  for (const [w, d, y] of [[4.7, 2.1, dais / 2], [4.06, 1.62, dais]]) for (const s of [-1, 1]) {
    f.box(m.ivory, [0, y - 0.015, middle + (s * d) / 2], [w + 0.05, 0.03, 0.05])
    f.box(m.ivory, [(s * w) / 2, y - 0.015, middle], [0.05, 0.03, d])
  }
  // Linen on the table, hanging over both ends.
  f.box(m.linen, [0, dais + 0.952, middle], [2.62, 0.012, 0.62])
}

/** Seven-sided baldachin, five metres wide, with fifty lamps, vines, grapes and wheat. */
function baldachin(f: Fabric, m: Palette) {
  const R = 2.5, Y = 6.9
  const shell = new T.BufferGeometry()
  const xyz: number[] = [], uv: number[] = [], idx: number[] = []
  const section = [[0.05, 0.74], [0.3, 0.7], [0.62, 0.52], [0.86, 0.27], [0.97, 0.08], [1, -0.07], [0.985, -0.22]]
  const n = 98
  section.forEach(([r, y], j) => {
    for (let k = 0; k <= n; k++) {
      const a = (circle * k) / n
      // The skin sags a little between its seven ribs.
      const p = round(a, R * r * (1 - 0.02 * sin(3.5 * a) ** 2 * r), Y + y)
      xyz.push(...p)
      uv.push(k / 7, j)
      if (j && k) {
        const b = j * (n + 1) + k
        idx.push(b - n - 2, b - n - 1, b, b - n - 2, b, b - 1)
      }
    }
  })
  shell.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  shell.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  shell.setIndex(idx)
  shell.computeVertexNormals()
  shell.name = 'Baldachin / Haut'
  f.add(parchment, shell, [0, 0, 0])
  for (const [y, r] of [[-0.05, 0.022], [-0.22, 0.03]])
    for (let k = 0; k < 7; k++)
      for (let i = 0; i < 4; i++) f.line(m.gold, round((circle * (k + i / 4)) / 7, R * 1.005, Y + y), round((circle * (k + (i + 1) / 4)) / 7, R * 1.005, Y + y), r)
  for (let k = 0; k < 7; k++) {
    const a = (circle * k) / 7
    let last = round(a, 0.12, Y + 0.71)
    for (const [r, y] of section.slice(1)) {
      const next = round(a, R * r * 0.99, Y + y - 0.03)
      f.line(m.gold, last, next, 0.02)
      last = next
    }
    f.line(m.gold, round(a, R * 0.94, Y + 0.12), [2.4 * cos(a), 43, middle + 2.4 * sin(a)], 0.011)
  }
  const bulb = new T.LatheGeometry([[0, -0.1], [0.045, -0.085], [0.062, -0.03], [0.052, 0.04], [0.03, 0.075]].map(([x, y]) => new T.Vector2(x, y)), 14)
  const cap = new T.CylinderGeometry(0.018, 0.04, 0.05, 12)
  for (let i = 0; i < 50; i++) {
    const a = (circle * (i + 0.5)) / 50
    const drop = 0.34 + 0.2 * abs(sin(3.5 * a))
    const [x, y, z] = round(a, R * 0.985, Y - 0.22 - drop)
    f.line(m.gold, [x, Y - 0.22, z], [x, y + 0.08, z], 0.006)
    f.add(m.gold, cap, [x, y + 0.09, z])
    f.add(m.pendant, bulb, [x, y, z])
  }
  // Vines run along the rim. Grapes of glass hang at the corners.
  const leaf = new T.Shape()
  leaf.moveTo(0, 0)
  for (const [x, y] of [[0.32, -0.12], [0.5, 0.2], [0.3, 0.34], [0.42, 0.68], [0.16, 0.6], [0, 1], [-0.16, 0.6], [-0.42, 0.68], [-0.3, 0.34], [-0.5, 0.2], [-0.32, -0.12]]) leaf.lineTo(x, y)
  const foliage = new T.ShapeGeometry(leaf)
  const pip = new T.SphereGeometry(1, 10, 7)
  const rng = seed(727)
  const q = new T.Quaternion(), e = new T.Euler()
  for (let i = 0; i < 84; i++) {
    const a = (circle * (i + rng() * 0.6)) / 84
    const s = 0.14 + 0.1 * rng()
    e.set(PI - 0.4 + 0.8 * rng(), -a + PI / 2 + 0.7 * (rng() - 0.5), 1.4 * (rng() - 0.5), 'YXZ')
    f.add(vine, foliage, round(a, R * 1.03, Y - 0.02 - 0.2 * rng()), [s, s, s], q.setFromEuler(e).clone())
  }
  for (let k = 0; k < 14; k++) {
    const a = (circle * (k + 0.5)) / 14
    const size = k % 2 ? 1 : 0.72
    for (let i = 0; i < 26; i++) {
      const t = i / 26, r = 0.1 * size * (1 - t) ** 0.7
      const b = i * 2.4
      const [x, y, z] = round(a, R * 1.02, Y - 0.3 - 0.36 * size * t)
      f.add(grape, pip, [x + r * cos(b), y, z + r * sin(b)], [0.026, 0.028, 0.026])
    }
  }
  // Ears of wheat stand on the canopy like a field.
  const grain = new T.SphereGeometry(1, 6, 4)
  const ear = mergeGeometries([
    new T.CylinderGeometry(0.004, 0.007, 0.5, 5).translate(0, 0.25, 0),
    ...Array.from({ length: 14 }, (_, i) =>
      grain.clone().scale(0.013, 0.027, 0.011).rotateZ((i % 2 ? 1 : -1) * 0.4).translate((i % 2 ? 1 : -1) * 0.016, 0.44 + i * 0.016, 0).rotateY(i * 0.8),
    ),
  ])!
  ear.name = 'Baldachin / Ähren'
  for (let i = 0; i < 150; i++) {
    const a = circle * rng(), r = 0.28 + 0.66 * Math.sqrt(rng())
    const h = 0.74 - 0.67 * max(0, r - 0.2) ** 1.7
    const s = 0.9 + 0.5 * rng()
    e.set(0.5 * r, -a + PI / 2, 0.24 * (rng() - 0.5), 'YXZ')
    f.add(straw, ear, round(a, R * r, Y + h - 0.05), [s, s, s], q.setFromEuler(e).clone())
  }
  f.line(m.gold, [0, Y + 0.72, middle], [0, 5.9, middle], 0.014)
}

/** Tin pipes in three bays on either side of the presbytery, tallest at the edges of a bay. */
function organ(f: Fabric, m: Palette) {
  const body = new T.CylinderGeometry(1, 1, 1, 18, 1).translate(0, 0.5, 0)
  const foot = new T.CylinderGeometry(1, 0.32, 1, 18, 1, true).translate(0, 0.5, 0)
  const roll = new T.TorusGeometry(1, 0.05, 5, 18).rotateX(PI / 2)
  const lip = new T.Shape()
  lip.moveTo(-1, 0)
  lip.lineTo(1, 0)
  lip.lineTo(0, 3.4)
  lip.closePath()
  const upper = new T.ShapeGeometry(lip)
  for (const s of [-1, 1]) {
    f.box(m.timber, [s * 7.5, 0.55, -81], [6.15, 1.1, 0.72], 0, true)
    f.box(m.gold, [s * 7.5, 1.115, -80.63], [6.15, 0.03, 0.02])
    for (let bay = 0; bay < 3; bay++) {
      const centre = s * (5.45 + 2.05 * bay)
      const tall = [9.6, 11.4, 8.2][bay]
      for (const side of [-1, 1]) f.box(m.timber, [centre + side * 1.0, 1.1 + tall * 0.29, -81.03], [0.05, tall * 0.58, 0.42])
      const count = 13
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1) * 2 - 1
        const k = abs(u)
        const r = 0.052 + 0.024 * k
        const h = tall * (0.42 + 0.58 * k ** 1.25)
        const x = centre + u * 0.9
        const z = -80.98 + 0.12 * (1 - u * u)
        const base = 1.1 + 0.62 + 0.42 * (1 - k)
        f.add(tin, foot, [x, 1.1, z], [r, base - 1.1, r])
        f.add(tin, body, [x, base, z], [r, h, r])
        f.add(tin, roll, [x, base + h, z], [r, r, r])
        f.box(mouth, [x, base + 0.03, z + r * 0.93], [r * 1.35, r * 0.62, r * 0.3])
        f.add(tin, upper, [x, base + 0.03 + r * 0.31, z + r * 1.01], [r * 0.7, r * 0.7, 1])
      }
    }
  }
}
/** Seats of the clergy on both sides, the ambo and the tall candle of Easter. */
function presbytery(f: Fabric, m: Palette) {
  const seats = 7, pitch = 0.64, centre = -71.3
  for (const s of [-1, 1]) {
    const x = 5.5 * s, long = seats * pitch
    f.solid(5.42 * s, centre, 1.24, long + 0.1)
    f.box(m.timber, [x, 0.06, centre], [1.24, 0.12, long + 0.1])
    f.box(m.timber, [x + 0.12 * s, 0.5, centre], [0.46, 0.05, long])
    f.box(m.timber, [x + 0.39 * s, 0.72, centre], [0.06, 1.2, long + 0.04])
    f.box(m.timber, [x + 0.36 * s, 1.34, centre], [0.16, 0.05, long + 0.1])
    f.line(m.gold, [x + 0.27 * s, 1.315, centre - long / 2], [x + 0.27 * s, 1.315, centre + long / 2], 0.008)
    // The desk in front, with a shelf for the books.
    f.box(m.timber, [x - 0.52 * s, 0.5, centre], [0.05, 0.8, long + 0.04])
    f.box(m.timber, [x - 0.46 * s, 0.92, centre], [0.24, 0.035, long + 0.1])
    for (let i = 0; i <= seats; i++) {
      const z = centre + (i - seats / 2) * pitch
      f.box(m.timber, [x + 0.14 * s, 0.42, z], [0.48, 0.62, 0.045])
      f.box(m.timber, [x + 0.1 * s, 0.755, z], [0.5, 0.04, 0.075])
      if (i === seats) continue
      f.box(m.timber, [x + 0.345 * s, 0.93, z + pitch / 2], [0.03, 0.56, pitch - 0.16])
      f.box(m.timber, [x - 0.55 * s, 0.5, z + pitch / 2], [0.02, 0.58, pitch - 0.14])
      if ((i * 5 + (s > 0 ? 1 : 0)) % 3) f.box(m.porphyry, [x - 0.47 * s, 0.955, z + pitch / 2], [0.15, 0.03, 0.21], 0.1 * (i % 2 ? 1 : -1))
    }
  }
  // The ambo is cut from the same stone as the altar.
  const post = new T.CylinderGeometry(0.4, 0.31, 1.02, 4, 1).rotateY(PI / 4)
  const ambo = new T.BufferGeometry().copy(post.toNonIndexed())
  ambo.computeVertexNormals()
  ambo.name = 'Ambo'
  const at: XYZ = [4.1, 0, -67.9]
  f.solid(at[0], at[2], 0.95, 0.75)
  f.box(m.bone, [at[0], 0.06, at[2]], [0.95, 0.12, 0.75])
  f.add(m.porphyry, ambo, [at[0], 0.63, at[2]], [1.2, 1, 0.8])
  const slope = new T.Quaternion().setFromEuler(new T.Euler(-0.42, 0, 0))
  const plate = new T.BoxGeometry(1, 1, 1)
  f.add(m.porphyry, plate, [at[0], 1.17, at[2]], [0.72, 0.05, 0.5], slope)
  for (const s of [-1, 1]) f.add(m.linen, plate, [at[0] + 0.125 * s, 1.215, at[2] - 0.01], [0.24, 0.03, 0.33], slope)
  f.arch(m.iron, [at[0], 1.24, at[2] + 0.2], [at[0], 1.5, at[2] - 0.1], [at[0], 1.56, at[2] + 0.16], 0.006, 10)
  // The Easter candle on its stand.
  const turned = new T.LatheGeometry([[0, 0], [0.24, 0], [0.24, 0.04], [0.12, 0.09], [0.045, 0.16], [0.04, 0.42], [0.075, 0.47], [0.04, 0.52], [0.034, 0.92], [0.1, 1.0], [0.13, 1.04], [0.12, 1.06], [0, 1.06]].map(([x, y]) => new T.Vector2(x, y)), 28)
  f.solid(-4.1, -67.9, 0.5, 0.5)
  f.add(m.brass, turned, [-4.1, 0, -67.9])
  const pillar = new T.CylinderGeometry(0.042, 0.042, 1.1, 20)
  f.add(m.linen, pillar, [-4.1, 1.61, -67.9])
  f.box(m.porphyry, [-4.1, 1.78, -67.858], [0.012, 0.2, 0.006])
  f.box(m.porphyry, [-4.1, 1.81, -67.858], [0.06, 0.012, 0.006])
  f.jewel(m.lamp, [-4.1, 2.19, -67.9], [0.009, 0.026, 0.009])
}
export function sanctum(f: Fabric, m: Palette) {
  presbytery(f, m)
  block(f, m)
  baldachin(f, m)
  organ(f, m)
  consoleCase(f, m)
  const wax = new T.CylinderGeometry(1, 1.04, 1, 16)
  for (let j = -1; j <= 1; j += 2)
    for (let i = 0; i < 3; i++) {
      const x = j * (0.78 + 0.2 * i)
      f.add(m.gold, wax, [x, dais + 0.975, -72.2], [0.05, 0.03, 0.05])
      f.add(m.ivory, wax, [x, dais + 1.09, -72.2], [0.022, 0.2, 0.022])
      f.jewel(m.lamp, [x, dais + 1.21, -72.2], [0.007, 0.018, 0.007])
    }
}
