import { piece } from './pieces'
import * as T from 'three'
import { seed, vec, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { Masonry } from './masonry'

const { sin, cos, min, max, abs, pow, sqrt, floor, exp, hypot, PI } = Math
const { smoothstep, clamp } = T.MathUtils

// --- Noise -----------------------------------------------------------------------
function hash(x: number, y: number) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function noise(x: number, y: number) {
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
function clumps(x: number, y: number) {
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
type Gable = { x: number; top: number; low: number; high: number; deep: number; line: [number, number][] }
/** Distance of the side porches from the axis. */
export const porch = 12
const side: [number, number][] = [[0, 4.5], [10, 4.3], [16, 3.7], [20, 2.9], [24, 2.1], [28, 1.4], [32, 0.5]]
const gables: Gable[] = [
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
type Niche = { x: number; y: number; rx: number; ry: number; back: number; power?: number }
const niches: Niche[] = [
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
const stands: { x: number; y: number; size: number; figure: number; turn: number }[] = []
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

const outline = (g: Gable, y: number) => {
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
function field(x: number, y: number) {
  let f = -Infinity
  for (const g of gables) f = max(f, inside(g, x, y))
  f = max(f, min(massif(x) - y, 16.5 - abs(x)))
  for (const o of doors) f = min(f, -opening(o, x, y))
  return f
}
function depth(x: number, y: number) {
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

export function skin() {
  const cell = 0.08
  const x0 = -17,
    columns = Math.round(34 / cell),
    rows = Math.round(47.6 / cell)
  const stride = columns + 1
  const count = stride * (rows + 1)
  const px = new Float32Array(count),
    py = new Float32Array(count),
    pz = new Float32Array(count),
    f = new Float32Array(count)
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const k = j * stride + i
      px[k] = x0 + i * cell
      py[k] = j * cell
      f[k] = field(px[k], py[k])
    }
  // Move the vertices next to an edge onto it, so the outline is not stepped.
  for (let k = 0; k < count; k++) {
    if (abs(f[k]) > cell * 1.1) continue
    const x = px[k],
      y = py[k],
      d = 0.02
    const gx = (field(x + d, y) - field(x - d, y)) / (2 * d),
      gy = (field(x, y + d) - field(x, y - d)) / (2 * d)
    const g = gx * gx + gy * gy
    if (g < 0.01) continue
    if (f[k] < 0 || f[k] < cell * 0.45) {
      const step = clamp(f[k] / g, -cell * 0.9, cell * 0.9)
      px[k] -= gx * step
      py[k] = max(0, py[k] - gy * step)
      f[k] = 0.0001
    }
  }
  for (let k = 0; k < count; k++) pz[k] = f[k] > 0 ? depth(px[k], py[k]) : 0
  // Accessibility: how far a point lies below its surroundings.
  const blur = (source: Float32Array, r: number) => {
    const a = new Float32Array(count),
      b = new Float32Array(count)
    for (const [from, to, step, n, m, jump] of [
      [source, a, 1, rows + 1, stride, stride],
      [a, b, stride, stride, rows + 1, 1],
    ] as [Float32Array, Float32Array, number, number, number, number][])
      for (let line = 0; line < n; line++) {
        let sum = 0,
          weight = 0
        const at = (i: number) => line * jump + i * step
        for (let i = -r; i < m; i++) {
          if (i + r < m && f[at(i + r)] > 0) {
            sum += from[at(i + r)]
            weight++
          }
          if (i - r - 1 >= 0 && f[at(i - r - 1)] > 0) {
            sum -= from[at(i - r - 1)]
            weight--
          }
          if (i >= 0) to[at(i)] = weight > 0 ? sum / weight : 0
        }
      }
    return b
  }
  const fine = blur(blur(pz, 1), 1),
    mid = blur(blur(pz, 4), 3),
    broad = blur(blur(pz, 12), 9)
  const xyz: number[] = [],
    rgb: number[] = [],
    uv: number[] = [],
    normal: number[] = [],
    index: number[] = []
  // Slopes come from the relief itself, so the triangles leave no pattern.
  const slope = (k: number, step: number, at: Float32Array) => {
    const a = f[k - step] > 0 ? k - step : k,
      b = f[k + step] > 0 ? k + step : k
    const run = at[b] - at[a]
    if (run <= 0.01) return 0
    // On the steep flanks single points stand out as streaks, so take the smoothed relief.
    const soft = (fine[b] - fine[a]) / run,
      w = smoothstep(abs(soft), 0.5, 1.6)
    return ((pz[b] - pz[a]) / run) * (1 - w) + soft * w
  }
  const id = new Int32Array(count).fill(-1)
  const tone = (k: number) => {
    const small = clamp(0.5 + (fine[k] - mid[k]) * 3.1, 0, 1),
      large = clamp(0.62 + (fine[k] - broad[k]) * 0.95, 0, 1)
    const soot = 0.8 + 0.34 * noise(px[k] * 0.4, py[k] * 0.16)
    return (0.2 + 0.4 * small + 0.46 * large) * soot
  }
  const vertex = (k: number) => {
    if (id[k] < 0) {
      id[k] = xyz.length / 3
      xyz.push(px[k], py[k], pz[k])
      uv.push(px[k], py[k])
      const u = slope(k, 1, px),
        v = slope(k, stride, py),
        l = hypot(u, v, 1)
      normal.push(-u / l, -v / l, 1 / l)
      const t = tone(k)
      const warm = noise(px[k] * 0.55 + 40, py[k] * 0.4)
      rgb.push(t * 1.03, t * (0.93 + 0.05 * warm), t * (0.8 + 0.13 * warm))
    }
    return id[k]
  }
  const active = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= columns || j >= rows) return false
    const k = j * stride + i
    return f[k] > 0 && f[k + 1] > 0 && f[k + stride] > 0 && f[k + stride + 1] > 0
  }
  // The skin has a returned edge that runs back into the wall.
  const edge = (a: number, b: number) => {
    const o = xyz.length / 3
    const dx = px[b] - px[a],
      dy = py[b] - py[a],
      l = hypot(dx, dy) || 1
    for (const k of [a, b])
      for (const z of [pz[k], -0.2]) {
        xyz.push(px[k], py[k], z)
        uv.push(px[k] + z, py[k])
        normal.push(dy / l, -dx / l, 0)
        const t = tone(k) * (z > 0 ? 0.9 : 0.42)
        rgb.push(t, t * 0.94, t * 0.83)
      }
    index.push(o, o + 2, o + 1, o + 1, o + 2, o + 3)
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      if (!active(i, j)) continue
      const k = j * stride + i
      const a = vertex(k),
        b = vertex(k + 1),
        c = vertex(k + stride + 1),
        d = vertex(k + stride)
      if ((i + j) % 2) index.push(a, b, c, a, c, d)
      else index.push(a, b, d, b, c, d)
      if (!active(i - 1, j)) edge(k + stride, k)
      if (!active(i + 1, j)) edge(k + 1, k + stride + 1)
      if (!active(i, j + 1)) edge(k + stride + 1, k + stride)
      if (j && !active(i, j - 1)) edge(k, k + 1)
    }
  const g = new T.BufferGeometry()
  g.name = 'Geburtsfassade / Steinhaut'
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  g.setIndex(index)
  return g
}

/** Leaded lights with stone tracery, set in the window recesses. */
export function windows() {
  const stone = new Masonry(),
    glass = new Masonry()
  const side = vec(0, 0, 1)
  const at = (n: Niche, a: number, r: number, z: number): XYZ => {
    const p = n.power ?? 2
    const c = cos(a),
      s = sin(a)
    const k = r / pow(pow(abs(c), p) + pow(abs(s), p), 1 / p)
    return [n.x + n.rx * c * k, n.y + n.ry * s * k, z]
  }
  for (const n of niches.slice(-3)) {
    const sides = 28,
      z = n.back + 0.2
    for (let i = 0; i < sides; i++) {
      const a = (2 * PI * i) / sides,
        b = (2 * PI * (i + 1)) / sides
      const o = glass.vertex([n.x, n.y, z], 0, 0)
      glass.vertex(at(n, a, 0.94, z), 0, 0)
      glass.vertex(at(n, b, 0.94, z), 0, 0)
      glass.triangle(o, o + 1, o + 2)
      stone.bar(at(n, a, 0.93, z + 0.1), at(n, b, 0.93, z + 0.1), 0.17, 0.3, side, 1.05)
    }
    if (n.ry > 2) {
      stone.bar([n.x, n.y - n.ry * 0.93, z + 0.06], [n.x, n.y + n.ry * 0.35, z + 0.06], 0.11, 0.2, side)
      for (let k = 0; k < 4; k++) {
        const y = n.y - n.ry * (0.8 - 0.39 * k)
        for (const s of [-1, 1])
          for (let i = 0; i < 9; i++) {
            const c = (i / 9) * 2 * PI,
              d = ((i + 1) / 9) * 2 * PI
            const r = 0.09 * n.ry + 0.02
            stone.bar(
              [n.x + s * 0.43 + r * cos(c), y + r * 1.5 * sin(c), z + 0.05],
              [n.x + s * 0.43 + r * cos(d), y + r * 1.5 * sin(d), z + 0.05],
              0.065,
              0.13,
              side,
            )
          }
      }
    }
    const petals = n.ry > 2 ? 6 : 8,
      cy = n.ry > 2 ? n.y + n.ry * 0.58 : n.y,
      R = n.rx * 0.52
    for (let k = 0; k < petals; k++)
      for (let i = 0; i < 8; i++) {
        const q = (2 * PI * k) / petals
        const on = (t: number): XYZ => [
          n.x + R * cos(q) + 0.24 * cos(t),
          cy + R * sin(q) + 0.24 * sin(t),
          z + 0.05,
        ]
        stone.bar(on((2 * PI * i) / 8), on((2 * PI * (i + 1)) / 8), 0.055, 0.12, side)
      }
  }
  return { stone: stone.geometry('Geburtsfassade / Maßwerk', 40), glass: glass.geometry('Geburtsfassade / Glas', 20) }
}

/** The gables stand far out from the wall. Rough rock closes them on both sides. */
function flanks(c: Masonry) {
  for (const g of gables)
    for (const s of [-1, 1]) {
      const from = g.x && s === Math.sign(g.x) ? 0 : 15
      const rows = Math.round((g.top - 1 - from) / 0.24),
        columns = 14
      const at = (i: number, j: number): XYZ => {
        const y = from + ((g.top - 1 - from) * j) / rows
        const front = g.low + (g.high - g.low) * (y / g.top) - 0.25
        const t = i / columns,
          z = 0.3 + (front - 0.3) * t
        const run = 1 - abs(2 * noise(z * 2.3 + 2 * noise(z, y * 0.6), y * 0.62 + s) - 1)
        const bump = 0.75 * clumps(z * 0.8 + g.x, y * 0.62 + 7 * s) + 0.32 * clumps(z * 2.1 + 4, y * 1.7) + 0.26 * run * run + 0.12 * noise(z * 5, y * 4)
        return [g.x + s * (outline(g, y) - 0.5 + bump * (1 - 0.75 * t ** 4)), y, z]
      }
      const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i) => at(i, j)))
      const first = c.xyz.length / 3
      grid.forEach((row, j) => row.forEach((p, i) => {
        const near = (grid[j][Math.max(0, i - 1)][0] + grid[j][Math.min(columns, i + 1)][0] + grid[Math.max(0, j - 1)][i][0] + grid[Math.min(rows, j + 1)][i][0]) / 4
        c.vertex(p, p[2], p[1], clamp(0.84 + 2.2 * s * (p[0] - near), 0.5, 1.1))
      }))
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < columns; i++) {
          const k = first + j * (columns + 1) + i
          c.triangle(k, k + 1, k + columns + 2)
          c.triangle(k, k + columns + 2, k + columns + 1)
        }
    }
}

/** Plants and birds cover what would otherwise be bare stone between the porches. */
function foliage(c: Masonry, rand: () => number) {
  const free = (x: number, y: number) =>
    field(x, y) > 0.5 &&
    niches.every((n) => ((x - n.x) / (n.rx + 0.7)) ** 2 + ((y - n.y) / (n.ry + 0.8)) ** 2 > 1) &&
    stands.every((s) => abs(x - s.x) > 0.8 || y < s.y - 0.5 || y > s.y + 2.4)
  const normal = (x: number, y: number) => {
    const e = 0.35
    return vec((depth(x - e, y) - depth(x + e, y)) / (2 * e), (depth(x, y - e) - depth(x, y + e)) / (2 * e), 1).normalize()
  }
  const place = new T.Vector3()
  const leaf = (p: T.Vector3, n: T.Vector3, dir: T.Vector3, length: number, width: number, shade: number, lobes = true) => {
    const side = n.clone().cross(dir).normalize()
    const at = (u: number, v: number, lift: number) =>
      place.copy(p).addScaledVector(dir, u * length).addScaledVector(side, v * width).addScaledVector(n, lift * length).toArray() as XYZ
    // A carved leaf is thick: it rises from the ground, bulges on both sides
    // of a sunken midrib, curls over at the tip and turns down at its lobed rim.
    const rows = lobes ? 6 : 4
    const first = c.xyz.length / 3
    for (let j = 0; j <= rows; j++) {
      const u = j / rows
      const half = lobes ? sin(PI * (0.06 + 0.9 * u) ** 0.8) * (1 + 0.24 * cos(u * PI * 5)) : sin(PI * (0.08 + 0.88 * u) ** 0.85)
      const arc = 0.34 * sin(PI * 0.8 * u) - 0.05 * u
      for (let i = 0; i < 7; i++) {
        const v = [-1.02, -0.92, -0.5, 0, 0.5, 0.92, 1.02][i]
        const lift = arc + [-0.13, 0.0, 0.055, 0.0, 0.055, 0.0, -0.13][i]
        const q = at(u * (1 - 0.05 * abs(v)), v * half, lift)
        c.vertex(q, q[0], q[1], shade * [0.5, 0.86, 1.04, 0.7, 1.04, 0.86, 0.5][i])
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 6; i++) {
        const k = first + j * 7 + i
        c.triangle(k, k + 1, k + 8)
        c.triangle(k, k + 8, k + 7)
      }
  }
  for (let i = 0; i < 3000; i++) {
    const x = (rand() - 0.5) * 31,
      y = 3.5 + 42 * rand() ** 1.25
    // Growth gathers in garlands and leaves the stone to breathe in between.
    if (noise(x * 0.55 + 40, y * 0.38) < 0.47 || !free(x, y)) continue
    const n = normal(x, y)
    const p = vec(x, y, depth(x, y) - 0.04)
    const up = vec(0, 1, 0).addScaledVector(n, -n.y).normalize(),
      across = up.clone().cross(n)
    if (i % 9 === 0) {
      // A bird taking off: body, two raised wings and a fan of a tail.
      const a = (rand() - 0.5) * 1.6,
        size = 0.42 + 0.22 * rand()
      const dir = up.clone().multiplyScalar(cos(a)).addScaledVector(across, sin(a)).addScaledVector(n, 0.45).normalize()
      const flat = n.clone().addScaledVector(dir, -n.dot(dir)).normalize()
      const wing = flat.clone().cross(dir)
      p.addScaledVector(n, 0.16)
      leaf(p.clone().addScaledVector(dir, -0.5 * size), flat, dir, size * 1.25, size * 0.24, 1.12, false)
      for (const s of [-1, 1]) leaf(p, flat, wing.clone().multiplyScalar(s).addScaledVector(dir, 0.35).addScaledVector(flat, 0.4).normalize(), size, size * 0.26, 1.04, false)
      leaf(p.clone().addScaledVector(dir, -0.3 * size), flat, dir.clone().negate(), size * 0.75, size * 0.22, 0.95, false)
      continue
    }
    const count = 5 + floor(4 * rand()),
      size = 0.24 + 0.24 * rand() ** 2,
      turn = rand() * 6
    for (let k = 0; k < count; k++) {
      const a = turn + (k * 2 * PI) / count
      const dir = up.clone().multiplyScalar(cos(a)).addScaledVector(across, sin(a)).addScaledVector(n, 0.35 + 0.3 * rand()).normalize()
      leaf(p, n, dir, size * (0.8 + 0.4 * rand()), size * 0.36, 0.82 + 0.26 * rand())
    }
  }
}

/** Comet above the porch, crockets on the gables and the cross-topped finials. */
export function ornament() {
  const c = new Masonry()
  const rand = seed(1892)
  const knob = (p: XYZ, r: number, stretch = 1, shade = 1) => {
    const n = 14,
      m = 9
    const at = (i: number, j: number): XYZ => {
      const a = (i * 2 * PI) / n,
        b = PI * (j / m - 0.5)
      const k = r * (1 + 0.13 * cos(3 * a + (j * 5) / m))
      return [p[0] + k * sin(a) * cos(b), p[1] + k * stretch * sin(b), p[2] + k * cos(a) * cos(b)]
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) c.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), shade)
  }
  foliage(c, rand)
  flanks(c)
  // Star of Bethlehem with its tail, over the windows.
  const star: XYZ = [0, 19.2, depth(0, 19.2) + 0.3]
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4
    const r = k % 2 ? 0.8 : 1.3
    c.bar(star, [star[0] + r * sin(a), star[1] + r * cos(a), star[2] + 0.12], 0.42, 0.34, vec(0, 0, 1), 1.12, 0.08)
  }
  for (const g of gables) {
    // Crockets climb both edges. They lean outwards, never at even intervals.
    for (const s of [-1, 1]) {
      let y = 15 + 2 * rand()
      while (y < g.top - 2.5) {
        const w = outline(g, y)
        const t = y / g.top
        const z = g.low + (g.high - g.low) * t
        const x = g.x + s * (w - 0.15)
        const r = 0.12 + 0.24 * rand() ** 2
        c.bar([x - s * 0.3, y - 0.2, z - 0.3], [x + s * 0.42, y + 0.36, z + 0.12], 0.26, 0.4, vec(0, 0, 1), 0.78, 0.6)
        knob([x + s * 0.5, y + 0.5, z + 0.15], r, 0.9 + 0.9 * rand(), 0.86)
        knob([x + s * 0.24, y + 0.72, z + 0.36], r * 0.7, 1.4, 0.8)
        y += 1.55 + 1.1 * rand()
      }
    }
    if (!g.x) continue
    // Slender pinnacle on the side gables: stacked drums, a bud, a small cross.
    let y = g.top - 1.6
    for (const [r, h] of [
      [0.8, 1.1],
      [0.62, 1.2],
      [0.72, 0.4],
      [0.44, 1.1],
      [0.52, 0.3],
      [0.28, 0.9],
    ]) {
      const n = 10
      const at = (i: number, v: number, k: number): XYZ => {
        const a = (i * 2 * PI) / n
        const q = r * k * (1 + 0.1 * cos(5 * a))
        return [g.x + q * sin(a), y + v, 1.6 + q * cos(a)]
      }
      for (let i = 0; i < n; i++) {
        c.quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, h, 0.86), at(i, h, 0.86))
        c.quad(at(i, h, 0.86), at(i + 1, h, 0.86), [g.x, y + h, 1.6], [g.x, y + h, 1.6], 1.1)
        c.quad(at(i, 0, 1), at(i + 1, 0, 1), [g.x, y, 1.6], [g.x, y, 1.6], 0.6)
      }
      y += h
    }
    knob([g.x, y + 0.3, 1.6], 0.46, 1.2)
    c.bar([g.x, y + 0.6, 1.6], [g.x, y + 2.3, 1.6], 0.2, 0.2, vec(1, 0, 0), 1.1)
    c.bar([g.x - 0.6, y + 1.65, 1.6], [g.x + 0.6, y + 1.65, 1.6], 0.2, 0.2, vec(0, 1, 0), 1.1)
  }
  return c.geometry('Geburtsfassade / Krabben', 50)
}

export function crust(f: Fabric, m: Palette, p: (x: number, y: number, d: number) => XYZ, figures: T.BufferGeometry[]) {
  const yaw = PI / 2
  f.add(m.crust, piece('crust/skin', skin), p(0, 0, 0), [1, 1, 1], yaw)
  f.add(m.crust, piece('crust/ornament', ornament), p(0, 0, 0), [1, 1, 1], yaw)
  const { stone, glass } = piece('crust/windows', windows)
  f.add(m.carved, stone, p(0, 0, 0), [1, 1, 1], yaw)
  f.add(m.nightGlass, glass, p(0, 0, 0), [1, 1, 1], yaw)
  for (const s of stands) {
    const z = depth(s.x, s.y - 0.25) - 0.42
    f.add(m.carved, figures[s.figure], p(s.x, s.y, z), [s.size, s.size, s.size], yaw + s.turn)
  }
}
/** Outermost surface of the front at a point, for placing sculpture on it. */
export { depth as frontDepth }
