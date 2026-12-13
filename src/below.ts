import type { Ground, Point, Bounds } from './ground'
import type { Destination, Leg } from './directions'
import type { XYZ } from './fabric'

export type Deck = -10 | -18
export const spiralZ = -81.8,
  portalZ = -78.3
export const shafts = [
  [-31, -85, -10],
  [31, -85, -10],
  [184, -108, -18],
] as const
export const sites: Record<string, [string, Deck, Point, XYZ]> = {
  '#krypta': ['Krypta', -10, [0, -92], [0, -6.2, -66]],
  '#gaudi': ['Gaudís Grab', -10, [-15, -71.8], [-15, -9.07, -66.8]],
  '#josep': ['Josefskapelle', -10, [0, -91], [0, -6.66, -99]],
  '#sakristei': ['Sakristei', -10, [24, -74], [25, -8, -87]],
  '#museum': ['Museum', -10, [0, -60], [0, -7.9, -48]],
  '#modell': ['Hängemodell', -10, [0, -44], [0, -7.65, -36]],
  '#werkstatt': ['Modellwerkstatt', -10, [23, -50], [34, -8, -47]],
  '#technik': ['Technikraum', -10, [-24, -74], [-28, -8, -87]],
  '#garage': ['Tiefgarage', -10, [-31, -60], [-31, -8.34, -30]],
  '#metro': ['Metro · Sagrada Família', -18, [-33, -110], [20, -16, -113]],
  '#tunnel': ['Verbindungstunnel', -18, [58, -110], [94, -16.1, -112]],
  '#eixamplemetro': ['Metro · Eixample', -18, [147, -110], [185, -16, -113]],
  '#kanal': ['Kanalisation', -18, [-54, -87], [-56, -16, -40]],
}
export const lowerGoals = Object.entries(sites).map(
  ([street, [name, height, point]]): Destination => ({ street, name, point, height, index: 11 }),
)
export const apse = (angle: number, r: number): Point => [Math.sin(angle) * r, -79 - Math.cos(angle) * r]
export const ribs = Array.from({ length: 8 }, (_, i) => Math.PI * (i / 7 - 0.5))
export const stairs = (side: number, h: number, r = 2): Point => {
  const a = side * h * Math.PI * 0.4
  return [side * 21 + r * Math.sin(a), spiralZ + r * Math.cos(a)]
}
export function reserveOpenings(ground: Ground) {
  for (const s of [-1, 1]) ground.wall([21 * s - 3.08, 21 * s + 3.08, spiralZ - 3.08, spiralZ + 3.02])
  for (const [x, z] of shafts) ground.wall([x - 1.83, x + 1.83, z - 1.83, z + 1.83])
}
type Piece = { h: Deck; box: Bounds; kind: string }
export const barriers: Piece[] = []
function add(h: Deck, kind: string, x: number, z: number, w: number, d: number) {
  barriers.push({ h, kind, box: [x - w / 2, x + w / 2, z - d / 2, z + d / 2] })
}
// Physical partitions also drive route finding and the floor plan.
for (const s of [-1, 1]) {
  for (const [a, b] of [
    [-90, -85],
    [-72, -52],
    [-47, -25],
  ])
    add(-10, 'wall', s * 20, (a + b) / 2, 0.32, b - a)
  for (const [l, r] of [
    [20, 31],
    [35, 42],
  ])
    add(-10, 'wall', (s * (l + r)) / 2, -65, r - l, 0.32)
  for (const [l, r] of [
    [0, 9],
    [12, 20],
  ])
    add(-10, 'wall', (s * (l + r)) / 2, -65, r - l, 0.35)
  for (const [l, r] of [
    [0, 7],
    [12, 20],
  ])
    add(-10, 'wall', (s * (l + r)) / 2, -47, r - l, 0.34)
  for (let i = 0; i < 5; i++) add(-10, 'pew', s * 4.53, -76.7 - i * 1.48, 5.77, 0.68)
  for (const x of [4, 8, 13, 18.9]) add(-10, 'pilaster', s * x, -68.44, 0.8, 1)
  add(-10, 'altar', s * 6, -66.7, 2.59, 1.24)
  add(-10, 'grave', s * 15, -67.06, 2.17, 2.88)
  for (const z of [-57, -51]) for (const x of [4, 14.5]) add(-10, 'case', s * x, z, 3.84, 1.93)
  for (const z of [-31, -39]) add(-10, 'case', s * 13, z, 4.81, 2.54)
  for (const z of [-58, -53, -43, -37, -31]) add(-10, 'bench', s > 0 ? 29 : -38, z, s > 0 ? 8 : 5, 2.26)
  for (const z of [-58, -53, -43, -37, -31])
    add(-10, s > 0 ? 'mould' : 'parking', s > 0 ? 38 : -24, z, s > 0 ? 4 : 5, 2.25)
  for (const z of [-86, -80, -69]) add(-10, s > 0 ? 'oak' : 'pump', s * 25, z, 4, 2.43)
  for (const x of [35.3, 38.7]) add(-10, 'handrail', x * s, -79, 0.16, 16)
}
add(-10, 'table', 0, -70.54, 4.38, 1.62)
add(-10, 'altar', 0, -66.2, 5.37, 1.25)
add(-10, 'model', 0, -36.4, 8.06, 5.7)
for (const a of ribs) for (const r of [10.85, 16]) add(-10, 'column', ...apse(a, r), 1.05, 1.05)
for (const a of ribs.slice(0, 7)) add(-10, 'chapel', ...apse(a + Math.PI / 14, 18), 2.05, 1.59)
for (const [x, z, h] of shafts) add(h, 'lift', x, z, 3.04, 3.04)
for (const [a, b] of [
  [-45, 44],
  [140, 175],
])
  for (let x = a; x <= b; x += 9) add(-18, 'post', x, -114, 0.71, 0.71)
add(-18, 'track', 70, -116.6, 234, 3.71)
add(-18, 'water', -56, -59, 3.28, 68)
for (const x of [-37, 37]) for (const s of [-1, 1]) add(-18, 'shaft', x + 1.7 * s, -79, 0.2, 16)
export function inCrypt(x: number, z: number, pad = 0) {
  if (z >= -79) return z <= -65 + pad && Math.abs(x) <= 20 + pad
  if (z < -100 - pad) return false
  return ribs.slice(0, 7).every((a) => {
    const t = a + Math.PI / 14
    return Math.sin(t) * x - Math.cos(t) * (z + 79) <= 20 * Math.cos(Math.PI / 14) + pad
  })
}
export const lowerRooms: Bounds[] = [
  [-47, 189, -119, -105],
  [-39, -35, -106, -86],
  [35, 39, -106, -86],
  [-59, -46, -97, -93],
  [-60, -52, -99, -25],
  [-47, -38, -97, -93],
]
export const upperRooms: Bounds[] = [
  [-42, 42, -79, -25],
  [-42, -20, -90, -79],
  [20, 42, -90, -79],
]
const within = (x: number, z: number, [l, r, t, b]: Bounds, pad: number) =>
  x > l - pad && x < r + pad && z > t - pad && z < b + pad
export function belowFree(x: number, z: number, h: number, gap = 0.24) {
  if (h !== -10 && h !== -18) return false
  if (h === -10) {
    const w = Math.abs(x)
    if (
      !(
        w <= 42 - gap &&
        z <= -25 - gap &&
        (z >= -79 + gap || (w >= 20 + gap && z >= -90 + gap) || inCrypt(x, z, -gap))
      )
    )
      return false
    if (Math.hypot(w - 21, z - spiralZ) < 2.78 + gap) return false
    if (Math.abs(w - 37) < 1.74 + gap && z < -71 && z > -87 - gap) return false
  } else {
    if (!lowerRooms.some((box) => within(x, z, box, -gap))) return false
  }
  return !barriers.some((b) => b.h === h && within(x, z, b.box, gap))
}
export function belowName(x: number, z: number, h: number) {
  if (h < 0 && h > -10) return 'Wendeltreppe · Krypta'
  if (h < -10 && h > -18) return 'Treppe · Metro'
  if (h <= -18)
    return x < -47
      ? 'Kanalisation'
      : x > 132
        ? 'Metro · Eixample'
        : x > 46
          ? 'Verbindungstunnel'
          : 'Metro · Sagrada Família'
  if (z < -65)
    return Math.abs(x) > 20
      ? x < 0
        ? 'Technikraum'
        : 'Sakristei'
      : x < -12 && z > -73
        ? 'Gaudís Grab'
        : 'Krypta'
  return Math.abs(x) > 20
    ? x > 0
      ? 'Modellwerkstatt'
      : 'Tiefgarage'
    : z > -47
      ? 'Museum · Hängemodell'
      : 'Museum'
}
export function lowerLanding(x: number, z: number, h: number): Point | null {
  if (!Number.isFinite(x + z) || Math.abs(x) > 200 || z > -18 || z < -126) return null
  if (belowFree(x, z, h)) return [x, z]
  for (let r = 0.4; r <= 4.5; r += 0.4)
    for (let i = 0; i < 36; i++) {
      const q: Point = [x + r * Math.cos((i * Math.PI) / 18), z + r * Math.sin((i * Math.PI) / 18)]
      if (belowFree(...q, h, 0.45)) return q
    }
  return null
}
// The manual solver unwraps each spiral around the previous step, so the
// two landings directly above one another never connect through the slab.
export function lowerStep(x: number, z: number, h: number): number | null | undefined {
  const dx = Math.abs(x) - 21,
    dz = z - spiralZ
  if (h >= -10 && h <= 0 && Math.abs(dx) < 3.09 && Math.abs(dz) < 3.09) {
    const r = Math.hypot(dx, dz)
    if (r > 2.56 && dz > 2.2 && Math.abs(dx) < 0.92 && (Math.abs(h) < 0.29 || Math.abs(h + 10) < 0.29))
      return h > -1 ? 0 : -10
    if (r >= 3.03 && h === -10) return belowFree(x, z, h) ? h : null
    if (r > 2.56 || r < 1.09) return null
    const a = Math.atan2(dx, dz) / (0.4 * Math.PI)
    const y = a + 5 * Math.round((h - a) / 5)
    if (y > 0.29 || y < -10.29 || Math.abs(h - y) > 0.32) return null
    return y >= -0.145 ? 0 : y < -9.855 ? -10 : y
  }
  if (h <= -10 && Math.abs(Math.abs(x) - 37) < 1.43 && z <= -71 && z >= -87) {
    const y = -10 + (z + 71) / 2
    return Math.abs(h - y) < 0.23 ? y : null
  }
  if (h < 0) {
    if (h === -10 || h === -18) return belowFree(x, z, h) ? h : null
    if (h < -17.89 && belowFree(x, z, -18)) return -18
    if (h < -10 && h > -10.13 && belowFree(x, z, -10)) return -10
    return null
  }
  return undefined
}

// Rasterise on demand. Smoothing and local connectors check the same walls
// as free walking, including the corners of display cases and railings.
function roomPath(a: Point, b: Point, h: Deck) {
  const clear = (p: Point, q: Point) => {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 8) || 1
    for (let i = 0; i <= n; i++)
      if (
        !belowFree(
          p[0] + ((q[0] - p[0]) * i) / n,
          p[1] + ((q[1] - p[1]) * i) / n,
          h,
          i === 0 || i === n ? 0.235 : 0.364,
        )
      )
        return false
    return true
  }
  if (clear(a, b)) return [b]
  const id = ([x, z]: Point) => z * 1024 + x
  const point = (v: number): Point => [v - Math.round(v / 1024) * 1024, Math.round(v / 1024)]
  const start: Point = [Math.round(a[0]), Math.round(a[1])]
  const queue: number[] = [],
    parent = new Map<number, number>()
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const p: Point = [start[0] + i, start[1] + j]
      if (clear(a, p)) {
        queue.push(id(p))
        parent.set(id(p), id(p))
      }
    }
  for (let i = 0; i < queue.length; i++) {
    let v = queue[i]
    const p = point(v)
    if (Math.hypot(p[0] - b[0], p[1] - b[1]) < 2 && clear(p, b)) {
      const path: Point[] = [b, p]
      while (parent.get(v) !== v) {
        v = parent.get(v)!
        path.push(point(v))
      }
      path.push(a)
      const short: Point[] = []
      for (let j = path.length - 1; j > 0; ) {
        let k = 0
        while (k < j - 1 && !clear(path[j], path[k])) k++
        short.push(path[k])
        j = k
      }
      return short
    }
    for (const q of [v - 1, v + 1, v - 1024, v + 1024]) {
      if (parent.has(q)) continue
      const s = point(q)
      if (!belowFree(...s, h, 0.32) || !belowFree((p[0] + s[0]) / 2, (p[1] + s[1]) / 2, h, 0.32)) continue
      queue.push(q)
      parent.set(q, v)
    }
  }
  return null
}
export function undergroundRoute(
  start: Point,
  level: number,
  dest: Destination,
  above: (p: Point, h: number, d: Destination) => Leg[] | null,
) {
  const legs: Leg[] = []
  let here = start,
    h = level,
    valid = true
  const push = ([x, z]: Point, y: number, kind: Leg['kind'] = 'walk') => {
    legs.push({ x, z, h: y, kind })
    here = [x, z]
    h = y
  }
  function walk(p: Point) {
    const path = roomPath(here, p, h as Deck)
    if (!path) valid = false
    else for (const q of path) push(q, h)
  }
  function coil(side: number, end: number) {
    const y = h
    const n = Math.ceil(Math.abs(end - y) * 16) || 1
    for (let i = 0; i <= n; i++) {
      const k = i === n ? end : y + ((end - y) * i) / n
      push(stairs(side, k), k, 'steps')
    }
    push([side * 21, portalZ], end)
  }
  const stairSide = here[0] < 0 ? -1 : 1
  const onSpiral = Math.hypot(Math.abs(here[0]) - 21, here[1] - spiralZ) < 3.03
  if ((h < 0 && h > -10) || ((h === 0 || h === -10) && onSpiral)) {
    coil(stairSide, dest.height >= 0 ? 0 : -10)
  }
  if (h < -10 && h > -18) {
    const end = dest.height === -18 ? -18 : -10
    push([37 * stairSide, end === -18 ? -87 : -71], end, 'steps')
    push([37 * stairSide, end === -18 ? -88 : -70], end)
  }
  if (h >= 0 && dest.height < 0) {
    const side =
      Math.hypot(Math.abs(here[0]) - 21, here[1] - portalZ) < 5 ? stairSide : dest.point[0] < 0 ? -1 : 1
    const portal: Point = [side * 21, portalZ]
    const route = above(here, h, { point: portal, height: 0, name: 'Krypta', index: 11 })
    if (!route) return null
    legs.push(...route)
    here = portal
    h = 0
    coil(side, -10)
  }
  if ((h === -18 && dest.height > -18) || (h === -10 && dest.height === -18)) {
    const down = h === -10,
      x =
        (down && Math.hypot(Math.abs(here[0]) - 37, here[1] + 71) > 5 ? dest.point[0] : here[0]) < 0
          ? -37
          : 37
    walk([x, down ? -70 : -88])
    push([x, down ? -71 : -87], h)
    push([x, down ? -87 : -71], down ? -18 : -10, 'steps')
    push([x, down ? -88 : -70], h)
  }
  if (dest.height < 0) walk(dest.point)
  else {
    if (h < 0) {
      const side = here[0] < 0 ? -1 : 1
      walk([side * 21, portalZ])
      coil(side, 0)
    }
    const tail = above(here, h, dest)
    if (!tail) return null
    legs.push(...tail)
  }
  return valid ? legs : null
}
