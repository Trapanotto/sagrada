import * as T from 'three'
import { circle, closedStone, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'

// The two transepts are mirror images. Use a positive transverse coordinate
// for the plans, and change its sign only in the world-space placement.
export const towerHeight = 60
export const stairX = 25.69,
  stairZ = -67.5,
  stairTurns = 15.5
export const liftX = 25.75,
  liftZ = -52.5
const pitch = towerHeight / (stairTurns * circle)
const perTurn = 24,
  steps = perTurn * stairTurns
const rise = towerHeight / steps
const opening = 2.045
const inner = 0.82,
  outer = 1.78
const { cos, sin, PI, abs, hypot } = Math

export function stairTrack(height: number, side = 1): [number, number] {
  const a = PI + height / pitch
  return [side * (stairX + 1.35 * cos(a)), stairZ + 1.35 * sin(a)]
}

// At the top the last step is flush with a quadrant of the bridge. The
// opposite quadrant is kept clear at ground level for the stair exit.
function threshold(u: number, v: number) {
  return v >= -1e-6 && u >= inner && u <= outer
}
const shaftHalfWidth = 1.56,
  shaftFront = -53.91,
  shaftBack = -51.09
function inShaft(x: number, z: number) {
  return abs(abs(x) - liftX) < shaftHalfWidth && z > shaftFront && z < shaftBack
}
export function onBridge(x: number, z: number) {
  const X = abs(x)
  if (X <= 24.15 || X >= 28.15 || z <= -69.92 || z >= -50.08) return false
  if (inShaft(x, z)) return false
  const u = X - stairX,
    v = z - stairZ
  return hypot(u, v) >= 2.34 || threshold(u, v)
}
// Unwrap the stairs around the current floor, not the nearest absolute
// angle. Walking cannot skip a turn. Ending a flight may snap to a tread.
export function towerTread(x: number, z: number, floor: number) {
  const u = abs(x) - stairX,
    v = z - stairZ,
    r = hypot(u, v)
  if (r < inner || r > outer) return null
  const raw = Math.atan2(v, u) - PI
  const a = raw + circle * Math.round((floor / pitch - raw) / circle)
  const h = pitch * a
  if (h < -1e-6 || h > towerHeight + 1e-6) return null
  if (h < 1e-6) return 0
  if (h > towerHeight - 1e-6) return towerHeight
  return h
}
export function towerStep(x: number, z: number, previous: number): number | null {
  if (inShaft(x, z)) return null
  const u = abs(x) - stairX,
    v = z - stairZ,
    r = hypot(u, v)
  const h = towerTread(x, z, previous)
  if (h !== null && abs(previous - h) < 0.14) return h
  if (previous > towerHeight - 0.14 && onBridge(x, z)) return towerHeight
  if (previous < 0.14 && (r > 2.34 || threshold(-u, v))) return 0
  return null
}

// Horizontal slabs with true voids, including the soffits. In section the
// helical stair fits through the roof and comes out underneath the bell.
function slab(roof: boolean, side: number) {
  const shape = new T.Shape()
  const w = roof ? 3.75 : 2.605
  const d = roof ? 15 : 10.5
  shape.moveTo(-w, -d)
  shape.lineTo(-w, d)
  shape.lineTo(w, d)
  shape.lineTo(w, -d)
  shape.closePath()
  const origin = roof ? 26.25 : 26
  const x = (stairX - origin) * side,
    y = -60 - stairZ
  const stair = new T.Path()
  if (roof) stair.absarc(x, y, 2.21, 0, circle, false)
  else {
    stair.moveTo(x, y)
    stair.lineTo(x + opening * side, y)
    const start = side > 0 ? 0 : PI
    stair.absarc(x, y, opening, start, start + PI * 1.5 * side, side < 0)
    stair.closePath()
  }
  const shaft = new T.Path()
  const cx = (liftX - origin) * side,
    cy = -60 - liftZ
  const r = roof ? 1.31 : 1.17
  shaft.moveTo(cx - r, cy - r)
  shaft.lineTo(cx + r, cy - r)
  shaft.lineTo(cx + r, cy + r)
  shaft.lineTo(cx - r, cy + r)
  shaft.closePath()
  shape.holes.push(stair, shaft)
  const plate = closedStone(shape, roof ? 0.83 : 0.6, 42)
  plate.rotateX(-PI / 2)
  plate.name = roof ? 'Campanar / Volta' : 'Campanar / Pont'
  return plate
}

// Laminated, reflective spandrel glass between open steel cross-bracing.
// Keep the passenger sight line clear of the spandrels at both landings.
const opal = new T.MeshStandardMaterial({
  name: 'shaft',
  color: 0x395562,
  metalness: 0.33,
  roughness: 0.16,
  emissive: 0x061016,
  side: T.DoubleSide,
})
function shaft(f: Fabric, m: Palette, side: number) {
  const x = liftX * side
  const z = liftZ,
    head = towerHeight + 2.9
  f.bounds.wall([x - shaftHalfWidth, x + shaftHalfWidth, shaftFront, shaftBack])
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      f.box(m.iron, [x + 1.21 * a, head / 2 + 0.03, z + 1.21 * b], [0.112, head + 0.06, 0.112])
      f.line(m.brass, [x + 1.241 * a, 0.03, z + 1.26 * b], [x + 1.241 * a, head - 0.04, z + 1.26 * b], 0.024)
    }
    f.box(m.copper, [x + 1.192 * a, head / 2, z], [0.048, head, 0.141])
    f.line(m.iron, [x + 0.624 * a, 0, z + 1.178], [x + 0.624 * a, head, z + 1.178], 0.022)
  }
  for (let j = 0; j < 4; j++) {
    const angle = (j * PI) / 2
    const point = (u: number, h: number): XYZ => [
      x + u * cos(angle) - 1.204 * sin(angle),
      h,
      z - u * sin(angle) - 1.204 * cos(angle),
    ]
    for (let i = 0; i < 21; i++) {
      const lower = (i * towerHeight) / 20
      const upper = i === 20 ? head + 0.02 : ((i + 1) * towerHeight) / 20
      const door = j === 0 && (i === 0 || i === 20)
      if (door) {
        for (const s of [-1, 1]) {
          f.box(m.porphyry, point(s * 0.971, lower + 1.282), [0.382, 2.564, 0.095])
          f.box(m.brass, point(s * 0.797, lower + 1.271), [0.036, 2.542, 0.11])
          const call = point(s * 1.007, lower + 1.137)
          f.box(m.brass, [call[0], call[1], call[2] - 0.068], [0.145, 0.308, 0.061])
          f.jewel(m.pendant, [call[0], call[1], call[2] - 0.109], [0.038, 0.038, 0.014])
        }
        f.box(m.brass, point(0, lower + 2.615), [2.34, 0.13, 0.102])
        f.box(m.pendant, point(0, lower + 2.604), [0.573, 0.029, 0.116])
        f.box(m.iron, point(0, (lower + 2.68 + upper) * 0.5), [2.34, upper - lower - 2.68, 0.067])
        continue
      }
      f.box(opal, point(0, lower + 0.399), [2.347, 0.735, 0.046], angle)
      for (const h of [lower + 0.047, lower + 0.77]) f.box(m.brass, point(0, h), [2.381, 0.068, 0.092], angle)
      const sign = (i + j) % 2 === 0 ? 1 : -1
      f.line(m.iron, point(-1.199 * sign, lower + 0.782), point(1.199 * sign, upper), 0.043)
      f.line(m.brass, point(-0.923 * sign, lower + 0.775), point(1.199 * sign, upper - 0.248), 0.015)
      f.jewel(m.brass, point(1.17 * sign, upper - 0.047), [0.081, 0.081, 0.081])
    }
  }
  f.box(m.iron, [x, head + 0.016, z], [2.612, 0.145, 2.613])
  f.box(m.copper, [x, head + 0.115, z], [2.684, 0.06, 2.684])
  for (const u of [-0.671, 0.671]) {
    f.box(m.timber, [x + u, head + 0.346, z], [0.214, 0.43, 2.293])
    f.line(m.iron, [x + u, head + 0.526, z - 0.34], [x + u, head + 0.526, z + 0.34], 0.254)
  }
}

export function ascent(f: Fabric, m: Palette) {
  const step = wedge()
  for (const side of [-1, 1]) {
    f.add(m.ivory, slab(true, side), [26.25 * side, 30.085, -60])
    f.add(m.blocks, slab(false, side), [26 * side, towerHeight - 0.6, -60])
    shaft(f, m, side)
    spiral(f, m, side, step)
  }
}

function wedge() {
  const shape = new T.Shape()
  const half = PI / perTurn
  shape.absarc(0, 0, 2.02, -half, half, false)
  shape.absarc(0, 0, 0.46, half, -half, true)
  shape.closePath()
  const g = new T.ExtrudeGeometry(shape, {
    depth: rise - 0.013,
    bevelEnabled: true,
    bevelSize: 0.006,
    bevelThickness: 0.0065,
    curveSegments: 2,
    bevelSegments: 1,
  })
  g.rotateX(-PI / 2)
  g.name = 'Campanar / Graó'
  g.userData.cell = 13
  return g
}

function spiral(f: Fabric, m: Palette, side: number, step: T.BufferGeometry) {
  const axis = stairX * side
  const at = (n: number, r: number, dy: number): XYZ => {
    const a = PI + (n * circle) / perTurn
    return [side * (stairX + r * cos(a)), rise * n + dy, stairZ + r * sin(a)]
  }
  f.line(m.granite, [axis, 0, stairZ], [axis, towerHeight + 1.07, stairZ], 0.532)
  f.solid(axis, stairZ, 0.98, 3.44)
  // A low stone return and brass handrail along the edge of the open well.
  for (let i = 0; i < steps; i++) {
    const angle = PI + ((i + 0.5) * circle) / perTurn
    const rotation = side > 0 ? -angle : angle - PI
    f.add(m.ivory, step, [axis, i * rise + 0.0065, stairZ], [1, 1, 1], rotation)
    f.line(m.brass, at(i, 0.64, 0.006), at(i, 1.95, 0.006), 0.015)
    f.line(m.iron, at(i, 1.99, 0), at(i, 1.99, 1.045), 0.024)
    f.line(m.timber, at(i, 1.99, 1.045), at(i + 1, 1.99, 1.045), 0.055)
    f.line(m.brass, at(i, 0.61, 0.916), at(i + 1, 0.61, 0.916), 0.036)
    if (i % 6 === 0) {
      f.line(m.brass, at(i, 0.5, 0.905), at(i, 0.63, 0.905), 0.028)
      f.line(m.brass, at(i, 1.99, 0.759), at(i, 1.99, 0.813), 0.045)
      f.jewel(m.pendant, at(i, 0.529, 0.395), [0.042, 0.081, 0.042])
    }
  }
  // Deck guard independent of the descending helical handrail.
  const count = 36
  for (let i = 0; i <= count; i++) {
    const n = steps - i / 2
    const off = towerHeight - n * rise
    f.line(m.iron, at(n, 2.086, off), at(n, 2.086, off + 1.066), 0.023)
    if (i) f.line(m.gold, at(n, 2.086, off + 1.066), at(n + 0.5, 2.086, off + 1.066 - rise * 0.5), 0.039)
  }
  for (const upper of [true, false]) {
    const x = axis + side * (upper ? 0.556 : -0.556)
    const y = upper ? towerHeight : 0
    f.line(m.gold, [x, y + 1.066, stairZ], [x, y + 1.066, stairZ + 2.055], 0.042)
    for (let j = 0; j <= 8; j++) {
      const z = stairZ + j * 0.254
      f.line(m.iron, [x, y, z], [x, y + 1.066, z], 0.024)
    }
  }
}
