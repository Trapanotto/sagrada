import * as T from 'three'
import { circle, seed, vec, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { Masonry } from './masonry'

const { sin, cos, floor } = Math

/** A tower crane: lattice mast, slewing cab, jib with trolley and counterweight. */
function crane(height: number, reach: number) {
  const steel = new Masonry(),
    dark = new Masonry()
  const X = vec(1, 0, 0),
    Z = vec(0, 0, 1)
  const w = 0.95,
    panel = 2.1
  const n = Math.round(height / panel)
  const corners: [number, number][] = [
    [-w, -w],
    [w, -w],
    [w, w],
    [-w, w],
  ]
  for (const [x, z] of corners) steel.bar([x, 0, z], [x, height, z], 0.19, 0.19, X)
  for (let k = 0; k < n; k++) {
    const y = (k * height) / n,
      t = ((k + 1) * height) / n
    corners.forEach(([x, z], i) => {
      const [u, v] = corners[(i + 1) % 4]
      steel.bar([x, y, z], [u, y, v], 0.09, 0.09, vec(0.3, 1, 0.2))
      if ((k + i) % 2) steel.bar([x, y, z], [u, t, v], 0.08, 0.08, vec(0.3, 1, 0.2))
      else steel.bar([u, y, v], [x, t, z], 0.08, 0.08, vec(0.3, 1, 0.2))
    })
  }
  const y = height
  dark.bar([0, y, 0], [0, y + 0.9, 0], 2.5, 2.5, X)
  // The driver's cab hangs beside the mast.
  steel.bar([1.9, y - 0.6, 1.1], [1.9, y + 1.7, 1.1], 1.5, 1.7, X)
  dark.bar([1.95, y + 0.2, 1.25], [1.95, y + 1.4, 1.25], 1.54, 1.76, X)
  // Triangular jib, two lower chords and one above.
  const chord = (x: number, lift: number, side: number): XYZ => [x, y + 1 + lift, side]
  const tip = reach,
    tail = -reach * 0.27
  steel.bar(chord(tail, 0, -0.75), chord(tip, 0, -0.75), 0.15, 0.15, Z)
  steel.bar(chord(tail, 0, 0.75), chord(tip, 0, 0.75), 0.15, 0.15, Z)
  steel.bar(chord(0, 1.7, 0), chord(tip, 1.05, 0), 0.17, 0.17, Z)
  for (let x = 0; x < tip - 1; x += 1.9)
    for (const s of [-1, 1]) {
      const h = 1.7 - (0.65 * x) / tip
      steel.bar(chord(x, 0, s * 0.75), chord(x + 0.95, h, 0), 0.065, 0.065, Z)
      steel.bar(chord(x + 0.95, h, 0), chord(x + 1.9, 0, s * 0.75), 0.065, 0.065, Z)
      if (s > 0) steel.bar(chord(x, 0, -0.75), chord(x, 0, 0.75), 0.065, 0.065, X)
    }
  // Apex and stays.
  for (const [x, s] of [
    [-0.8, -0.8],
    [-0.8, 0.8],
    [0.8, -0.8],
    [0.8, 0.8],
  ])
    steel.bar([x, y + 0.9, s], [0, y + 8.4, 0], 0.17, 0.17, X)
  for (const s of [-0.1, 0.1]) {
    dark.bar([0, y + 8.3, s], chord(tip * 0.4, 1.45, s), 0.06, 0.06, Z)
    dark.bar([0, y + 8.3, s], chord(tip * 0.82, 1.15, s), 0.06, 0.06, Z)
    dark.bar([0, y + 8.3, s], chord(tail * 0.93, 0, s), 0.06, 0.06, Z)
  }
  for (let k = 0; k < 4; k++) dark.bar([tail + 0.5 + k * 0.75, y - 1.6, 0], [tail + 0.5 + k * 0.75, y + 1, 0], 0.62, 1.5, X, 3)
  // Trolley, rope and hook block.
  const load = tip * 0.63
  dark.bar(chord(load - 0.8, -0.2, 0), chord(load + 0.8, -0.2, 0), 1.3, 0.3, Z)
  for (const s of [-0.25, 0.25]) dark.bar([load + s, y + 0.8, 0], [load + s * 0.5, y - 17, 0], 0.11, 0.11, Z)
  dark.bar([load, y - 18.1, 0], [load, y - 17, 0], 0.5, 0.36, Z)
  return { steel: steel.geometry('Kran / Gitter', 20), dark: dark.geometry('Kran / Seile', 20) }
}

/** The Glory front as it stands in 2026: rough walls, column drums, scaffolding. */
export function works(f: Fabric, m: Palette) {
  const rand = seed(2026)
  const tube = 0.032
  // Bonding stones left projecting where the narthex will be tied in.
  const wall = new Masonry()
  for (const s of [-1, 1])
    for (const x of [6.7, 15.9, 23.4]) {
      const top = x < 10 ? 13.6 : x < 20 ? 19 : 11
      const step = 0.62
      for (let y = 0; y < top; y += step) {
        const t = y / top
        const reach = (x < 20 ? 3.7 : 3.2) * (1 - t) ** 0.8 + 0.5 + (floor(y / step) % 4 === 3 ? 0.34 : 0)
        const w = 1.12
        const a = s * x - w,
          b = s * x + w,
          z0 = 0.4,
          z1 = 0.6 + reach,
          h = y + step - 0.02
        wall.quad([a, y, z1], [b, y, z1], [b, h, z1], [a, h, z1], 0.94 + 0.12 * rand())
        wall.quad([a, h, z0], [a, h, z1], [b, h, z1], [b, h, z0], 1.08)
        for (const u of [a, b]) wall.quad([u, y, z0], [u, y, z1], [u, h, z1], [u, h, z0], 0.9)
      }
      f.solid(s * x, 2.4, 2.4, 4.4)
    }
  f.add(m.palestone, wall.geometry('Glorienfassade / Verzahnung', 20), [0, 0, 0])
  // Seven columns are planned for the porch. The drums stand at different heights.
  const drum = new T.CylinderGeometry(1, 1, 1, 28)
  const drums = [
    [-20, 2.4],
    [-13.6, 4.8],
    [-6.6, 3.2],
    [6.6, 5.6],
    [13.6, 1.6],
    [20, 3.2],
  ]
  for (const [x, height] of drums) {
    const z = 8.4
    f.box(m.boulder, [x, 0.22, z], [3.3, 0.44, 3.3])
    for (let y = 0.44; y < height; y += 0.8) {
      f.add(m.granite, drum, [x, y + 0.395, z], [1.05, 0.785, 1.05], rand() * 6)
      f.add(m.concrete, drum, [x, y + 0.795, z], [1, 0.02, 1])
    }
    const top = 0.44 + Math.ceil((height - 0.44) / 0.8) * 0.8
    for (let i = 0; i < 14; i++) {
      const a = (i * circle) / 14
      const p = (h: number): XYZ => [x + 0.66 * sin(a), h, z + 0.66 * cos(a)]
      f.line(m.rebar, p(top - 0.1), p(top + 1.1 + 0.3 * rand()), 0.018)
      if (i < 7) continue
    }
    for (const h of [0.35, 0.7])
      for (let i = 0; i < 12; i++) {
        const a = (i * circle) / 12,
          b = ((i + 1) * circle) / 12
        f.line(m.rebar, [x + 0.67 * sin(a), top + h, z + 0.67 * cos(a)], [x + 0.67 * sin(b), top + h, z + 0.67 * cos(b)], 0.01)
      }
    f.solid(x, z, 3.3, 3.3)
  }
  // Scaffolding in front of both side walls. The middle stays free for visitors.
  const plank = new T.BoxGeometry(1, 1, 1)
  for (const s of [-1, 1]) {
    const from = 8.2,
      bays = 4,
      bay = 1.62,
      lifts = s < 0 ? 13 : 8,
      lift = 2
    const xs = Array.from({ length: bays + 1 }, (_, i) => s * (from + i * bay))
    const zs = [1.15, 2.25]
    for (const x of xs)
      for (const z of zs) {
        f.line(m.galvanised, [x, 0.05, z], [x, lifts * lift + 1.1, z], tube)
        f.box(m.timber, [x, 0.03, z], [0.34, 0.06, 0.34])
      }
    for (let k = 1; k <= lifts; k++) {
      const y = k * lift
      for (const z of zs) f.line(m.galvanised, [xs[0], y, z], [xs[bays], y, z], tube)
      for (const h of [0.5, 1]) f.line(m.galvanised, [xs[0], y + h, zs[1]], [xs[bays], y + h, zs[1]], tube * 0.8)
      for (const x of xs) f.line(m.galvanised, [x, y, zs[0]], [x, y, zs[1]], tube)
      for (let i = 0; i < bays; i++) {
        const x = (xs[i] + xs[i + 1]) / 2
        for (const d of [0.2, 0.55, 0.9])
          f.add(m.timber, plank, [x, y + 0.045, zs[0] + d], [bay - 0.03, 0.045, 0.31])
        f.box(m.timber, [x, y + 0.15, zs[1] - 0.03], [bay - 0.03, 0.17, 0.03])
        if ((i + k) % 3 === 0) f.line(m.galvanised, [xs[i], y - lift, zs[1]], [xs[i + 1], y, zs[1]], tube * 0.85)
      }
      // Ladders alternate between two bays.
      const i = 1 + (k % 2)
      const x = (xs[i] + xs[i + 1]) / 2
      for (const d of [-0.2, 0.2]) f.line(m.galvanised, [x + d, y - lift + 0.05, zs[0] + 0.62], [x + d, y + 0.8, zs[0] + 0.2], 0.022)
      for (let r = 0; r < 7; r++) {
        const t = r / 7
        const h = y - lift + 0.25 + t * 2.4,
          z = zs[0] + 0.6 - 0.36 * t
        f.line(m.galvanised, [x - 0.2, h, z], [x + 0.2, h, z], 0.014)
      }
    }
    f.solid(s * (from + (bays * bay) / 2), 1.7, bays * bay + 0.2, 1.3)
  }
  // Pallets of cut stone, timber and a site cabin, kept to the side.
  for (const [x, z, a] of [
    [-17.4, 14.6, 0.1],
    [-14.9, 14.9, 0.05],
    [17.2, 14.7, -0.07],
  ]) {
    f.box(m.timber, [x, 0.09, z], [1.5, 0.14, 1.2], a)
    for (let k = 0; k < 6; k++) {
      const u = (k % 2) * 0.7 - 0.35,
        v = (floor(k / 2) % 2) * 0.56 - 0.28,
        h = 0.42 + floor(k / 4) * 0.5
      f.box(m.palestone, [x + u * cos(a) + v * sin(a), h, z - u * sin(a) + v * cos(a)], [0.66, 0.48, 0.52], a + 0.03 * k)
    }
    f.solid(x, z, 1.6, 1.4)
  }
  for (const { at, turn, height, reach, paint } of [
    { at: [-29.5, 0, 8.5] as XYZ, turn: 0.62, height: 92, reach: 48, paint: m.craneOrange },
    { at: [30.5, 0, -88] as XYZ, turn: 2.5, height: 104, reach: 44, paint: m.craneBlue },
  ]) {
    const { steel, dark } = crane(height, reach)
    f.box(m.concrete, [at[0], 0.3, at[2]], [4.4, 0.6, 4.4])
    f.solid(at[0], at[2], 4.4, 4.4)
    f.add(paint, steel, [at[0], 0.6, at[2]], [1, 1, 1], turn)
    f.add(m.iron, dark, [at[0], 0.6, at[2]], [1, 1, 1], turn)
  }
}
