import { piece } from './pieces'
import * as T from 'three'
import { type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'

const { sin, cos, min, max, abs, pow, sqrt, floor, exp, hypot, PI } = Math
const { smoothstep, clamp } = T.MathUtils

// --- Noise -----------------------------------------------------------------------
function hash(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise(x: number, y: number) {
  const X = floor(x),
    Y = floor(y)
  let u = x - X,
    v = y - Y
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  const a = hash(X, Y),
    b = hash(X + 1, Y),
    c = hash(X, Y + 1),
    d = hash(X + 1, Y + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
/** Rounded clumps: leaves, clouds and rough-hewn lumps of stone. */
export function clumps(x: number, y: number) {
  const X = floor(x),
    Y = floor(y)
  let best = 9
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = X + i + 0.15 + 0.7 * hash(X + i, Y + j),
        cy = Y + j + 0.15 + 0.7 * hash(X + i + 91, Y + j + 37)
      best = min(best, (x - cx) ** 2 + (y - cy) ** 2)
    }
  return sqrt(max(0, 1 - best * 1.35))
}

// --- Composition -----------------------------------------------------------------
// x runs along the front, y upwards and depth out of the wall, all in metres.
// Hope, Charity and Faith: three steep gables over three deep porches.
// Below them the whole front is one mass of stone. Widths and heights follow photographs.
export type Gable = { x: number; top: number; low: number; high: number; deep: number; line: [number, number][] }
/** Distance of the side porches from the axis. */
export const porch = 12
const side: [number, number][] = [[0, 4.5], [10, 4.3], [16, 3.7], [20, 2.9], [24, 2.1], [28, 1.4], [32, 0.5]]
export const gables: Gable[] = [
  { x: 0, top: 47, low: 4.9, high: 2.9, deep: 1.7, line: [[0, 7.6], [14, 7.2], [19, 5.9], [24, 4.5], [30, 3.4], [37, 2.7], [43, 1.8], [47, 0.5]] },
  { x: -porch, top: 32, low: 4.2, high: 2.6, deep: 1.4, line: side },
  { x: porch, top: 32, low: 4.2, high: 2.6, deep: 1.4, line: side },
]
/** Top of the stone that fills the front between the gables. */
const massif = (x: number) => 17.2 + 2.2 * (noise(x * 0.8 + 5, 2) - 0.5) - 3.2 * smoothstep(abs(x), 14.2, 16.6)
type Opening = { x: number; foot: number; half: number; head: number }
const doors: Opening[] = [
  { x: 0, foot: -1, half: 2.95, head: 12.6 },
  { x: -porch, foot: -1, half: 1.5, head: 5.4 },
  { x: porch, foot: -1, half: 1.5, head: 5.4 },
]
/** Recesses hold the sculpture and the windows. `back` is their depth in the wall. */
export type Niche = { x: number; y: number; rx: number; ry: number; back: number; power?: number }
export const niches: Niche[] = [
  { x: 0, y: 15.9, rx: 2.75, ry: 2.75, back: 1.5 },
  { x: -porch, y: 15.6, rx: 2.55, ry: 2.9, back: 1.5 },
  { x: porch, y: 15.6, rx: 2.55, ry: 2.9, back: 1.5 },
  // Coronation of the Virgin below the point of the central gable.
  { x: 0, y: 27.2, rx: 2.05, ry: 3.3, back: 0.9 },
  { x: -porch, y: 22.4, rx: 1.15, ry: 2.2, back: 0.9 },
  { x: porch, y: 22.4, rx: 1.15, ry: 2.2, back: 0.9 },
  // Paired windows above the Holy Family and one light over each side door.
  { x: -1.35, y: 21.2, rx: 0.98, ry: 2.2, back: 0.95, power: 3 },
  { x: 1.35, y: 21.2, rx: 0.98, ry: 2.2, back: 0.95, power: 3 },
  { x: 0, y: 33.4, rx: 0.98, ry: 0.98, back: 0.95 },
]
export const stands: { x: number; y: number; size: number; figure: number; turn: number }[] = []
for (const s of [-1, 1]) {
  const k = s > 0 ? 1 : 0
  stands.push(
    { x: 4.6 * s, y: 17.4, size: 0.92, figure: 2 + k, turn: -0.3 * s },
    { x: 3.9 * s, y: 21.6, size: 0.86, figure: k, turn: -0.35 * s },
    { x: 3.3 * s, y: 25.4, size: 0.86, figure: 4 + k, turn: -0.35 * s },
    { x: 2.35 * s, y: 31.1, size: 0.8, figure: 1 - k, turn: -0.2 * s },
    { x: 14.7 * s, y: 10.4, size: 0.92, figure: 5 - k, turn: 0.1 * s },
    { x: 14.1 * s, y: 18.4, size: 0.84, figure: 3 - k, turn: 0 },
    { x: 7.9 * s, y: 13.2, size: 0.8, figure: k, turn: 0.1 * s },
    // Large musicians and angels beside the doors, clear of the palm columns.
    { x: 6.2 * s, y: 8.3, size: 1, figure: 2 + k, turn: -0.24 * s },
    { x: 8.6 * s, y: 8.3, size: 1, figure: s > 0 ? 4 : 1, turn: 0.24 * s },
    { x: 14.7 * s, y: 6, size: 1, figure: s > 0 ? 5 : 0, turn: -0.24 * s },
  )
}

stands.push(
  // The Coronation: Mary in the middle, one step lower, Christ and Joseph turn towards her.
  { x: -0.9, y: 25.45, size: 1.1, figure: 6, turn: 0.72 },
  { x: 0.02, y: 24.9, size: 1, figure: 4, turn: -0.12 },
  { x: 1.0, y: 25.5, size: 1.12, figure: 7, turn: -0.62 },
  { x: -porch, y: 20.8, size: 0.9, figure: 5, turn: 0.1 },
  { x: porch, y: 20.8, size: 0.9, figure: 1, turn: -0.1 },
)

export const outline = (g: Gable, y: number) => {
  if (y >= g.top) return -(y - g.top) * 0.5
  const i = Math.max(1, g.line.findIndex(([h]) => h > y))
  const [a, u] = g.line[i - 1],
    [b, v] = g.line[i]
  return u + ((v - u) * (y - a)) / (b - a)
}
/** Positive inside a gable, roughly the distance to its edge. */
const inside = (g: Gable, x: number, y: number) => (outline(g, y) - abs(x - g.x)) * 0.985
function opening(o: Opening, x: number, y: number) {
  const t = clamp((y - 0) / o.head, 0, 1.4)
  const w = o.half * (1 - pow(t, 2.6))
  return (w - abs(x - o.x)) * (0.55 + 0.45 * smoothstep(1 - t, 0, 0.6))
}
export function field(x: number, y: number) {
  let f = -Infinity
  for (const g of gables) f = max(f, inside(g, x, y))
  f = max(f, min(massif(x) - y, 16.5 - abs(x)))
  for (const o of doors) f = min(f, -opening(o, x, y))
  return f
}
export function depth(x: number, y: number) {
  // The mass steps back a little towards its upper edge.
  let h = y < massif(x) + 0.6 ? 2.5 - 0.05 * y - 1.3 * smoothstep(y, massif(x) - 1.6, massif(x) + 0.5) : 0.5
  const lump = noise(x * 0.62 + 7, y * 0.31) - 0.5
  for (const g of gables) {
    const e = inside(g, x, y)
    if (e < -0.6) continue
    const t = clamp(y / g.top, 0, 1)
    const front = g.low + (g.high - g.low) * t
    // The rim is a chain of heavy, half-melted blocks that hang like icicles.
    const beat = y * 0.74 + 1.6 * noise(y * 0.35, g.x)
    // Each block swells slowly and breaks off sharply at its underside.
    const phase = beat - floor(beat)
    const block = smoothstep(phase, 0, 0.16) * (1 - 0.72 * smoothstep(phase, 0.2, 1))
    const width = 0.92 + 0.3 * block + 0.34 * noise(y * 2.3, g.x + 3)
    const arch = 1 - pow(clamp(e / width, 0, 1) * 2 - 1, 2)
    const facet = abs(noise(x * 2.1, y * 1.3 + 9) - 0.5)
    const rim = front - 0.3 + 0.55 * pow(max(0, arch), 0.62) + 0.42 * block - 0.5 * facet
    const hollow =
      g.deep * smoothstep(e, width * 0.9, width + 2.1) * (1 - 0.55 * smoothstep(y, g.top * 0.62, g.top * 0.9))
    const loose = smoothstep(y, 9, 20)
    const plain = front - 0.42 - hollow
    // Only the free gable shows its rim. Lower down it sinks into the rock.
    let v = e < width ? plain + (rim - plain) * (0.35 + 0.65 * loose) : plain
    // Cloth-like folds and dripping stone below the rim.
    const drip = pow(noise(x * 2.3 + g.x, y * 0.23), 2)
    v += 0.62 * drip * smoothstep(e, width * 0.4, width * 1.2) * (1 - smoothstep(e, width + 0.8, width + 2.6))
    v -= 1.2 * smoothstep(-e, 0, 0.55)
    h = max(h, v)
  }
  const crust = clumps(x * 0.9 + 3, y * 0.72)
  const leaf = clumps(x * 2.5 + y * 0.8 + 11, y * 2.1 - x * 0.9 + 5)
  const grit = noise(x * 5.1 + y * 2.9, y * 4.1 - x * 3.2)
  // Ridged noise gives the broken, vertical grain of dripping stone.
  const run = 1 - abs(2 * noise(x * 3.1 + 2 * noise(x, y * 0.6), y * 0.62) - 1)
  const flute = 1 - abs(2 * noise(x * 7.3, y * 1.15 + 3) - 1)
  h += lump * 0.62 + 0.3 * crust * crust + 0.2 * leaf * leaf + 0.09 * grit + 0.24 * run * run + 0.085 * flute
  // Splayed jambs with a roll moulding around each porch.
  for (const o of doors) {
    const e = -opening(o, x, y)
    if (e > 1.5) continue
    const mould = 0.6 + (h - 0.6) * smoothstep(e, -0.1, 1.35)
    h = mould + 0.3 * exp(-pow((e - 0.42) / 0.2, 2)) + 0.24 * exp(-pow((e - 0.95) / 0.17, 2))
  }
  for (const n of niches) {
    const u = abs(x - n.x) / n.rx,
      v = abs(y - n.y) / n.ry
    const p = n.power ?? 2
    const r = pow(pow(u, p) + pow(v, p), 1 / p)
    if (r > 1.35) continue
    const w = smoothstep(r, 0.86, 1.06)
    const back = n.back + 0.12 * leaf
    h = back + (h - back) * w + 0.3 * exp(-pow((r - 1.12) / 0.09, 2))
  }
  // A console under every statue, and a shallow hollow behind it.
  for (const s of stands) {
    const u = (x - s.x) / 0.95,
      v = (y - s.y - 1.15) / 1.75
    const r = hypot(u, v)
    if (r < 1.25) h -= 0.8 * (1 - smoothstep(r, 0.55, 1.2))
    const below = s.y - y
    if (below > -0.1 && below < 1.9 && abs(x - s.x) < 1) {
      const k = 1 - clamp(below / 1.8, 0, 1)
      h += 0.95 * sqrt(max(0, 1 - pow((x - s.x) / (0.28 + 0.62 * k), 2))) * smoothstep(k, 0, 0.75) * smoothstep(below, -0.1, 0.02)
    }
  }
  return h
}

export function crust(f: Fabric, m: Palette, p: (x: number, y: number, d: number) => XYZ, figures: T.BufferGeometry[]) {
  const yaw = PI / 2
  f.add(m.crust, piece<T.BufferGeometry>('crust/skin'), p(0, 0, 0), [1, 1, 1], yaw)
  f.add(m.crust, piece<T.BufferGeometry>('crust/ornament'), p(0, 0, 0), [1, 1, 1], yaw)
  const { stone, glass } = piece<{ stone: T.BufferGeometry; glass: T.BufferGeometry }>('crust/windows')
  f.add(m.carved, stone, p(0, 0, 0), [1, 1, 1], yaw)
  f.add(m.nightGlass, glass, p(0, 0, 0), [1, 1, 1], yaw)
  for (const s of stands) {
    const z = depth(s.x, s.y - 0.25) - 0.42
    f.add(m.carved, figures[s.figure], p(s.x, s.y, z), [s.size, s.size, s.size], yaw + s.turn)
  }
}
/** Outermost surface of the front at a point, for placing sculpture on it. */
export { depth as frontDepth }
