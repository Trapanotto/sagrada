import * as T from 'three'
import { type XYZ, distantGeometry, circle } from './fabric'

// Parked cars. The body is one smooth skin drawn over a row of cross sections,
// with real wheel arches and glass that bows in both directions.
const { sin, cos, PI, abs, sqrt, min, max, hypot } = Math

// Kinds of surface, see NEIGHBOURHOOD in stone.frag.
const GLASS = 8,
  TRIM = 2,
  PAINT = 7,
  MATT = 3
const black = 0x15171a,
  pane = 0x1d272d
type Look = [color: number, kind: number] | null
const cache = new Map<number, T.Color>()

class Skin {
  private pos: number[] = []
  private dye: number[] = []
  private normal: number[] = []
  private uv: number[] = []
  private near: number[] = []
  private far: number[] = []
  /** Which distances the next faces are for. */
  level: 'both' | 'near' | 'far' = 'both'
  private point(p: XYZ, n: XYZ, [color, kind]: [number, number]) {
    let c = cache.get(color)
    if (!c) cache.set(color, (c = new T.Color(color)))
    this.pos.push(...p)
    this.normal.push(...n)
    this.dye.push(c.r, c.g, c.b)
    this.uv.push(kind, 0)
    return this.pos.length / 3 - 1
  }
  private face(...i: number[]) {
    if (this.level !== 'far') this.near.push(...i)
    if (this.level !== 'near') this.far.push(...i)
  }
  /** A smooth surface through rows of points. `look` paints every field, null leaves it out. */
  sheet(p: XYZ[][], look: (i: number, j: number) => Look, flip = false) {
    const rows = p.length,
      n = p[0].length
    const sum = p.map((r) => r.map((): XYZ => [0, 0, 0]))
    for (let i = 0; i + 1 < rows; i++)
      for (let j = 0; j + 1 < n; j++) {
        const a = p[i][j], b = p[i + 1][j + 1], c = p[i + 1][j], d = p[i][j + 1]
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]]
        const m: XYZ = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        for (const q of [sum[i][j], sum[i + 1][j], sum[i][j + 1], sum[i + 1][j + 1]]) for (let k = 0; k < 3; k++) q[k] += flip ? -m[k] : m[k]
      }
    const normal = sum.map((r) => r.map((v): XYZ => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }))
    for (let i = 0; i + 1 < rows; i++)
      for (let j = 0; j + 1 < n; j++) {
        const l = look(i, j)
        if (!l) continue
        const at = (a: number, b: number) => this.point(p[a][b], normal[a][b], l)
        const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1)
        if (flip) this.face(a, c, b, a, d, c)
        else this.face(a, b, c, a, c, d)
      }
  }
  box(color: number, [x, y, z]: XYZ, [w, h, d]: XYZ, kind = TRIM) {
    for (const axis of [0, 1, 2])
      for (const s of [-1, 1]) {
        const at = (u: number, v: number): XYZ => {
          const q = [0, 0, 0]
          q[axis] = s
          q[(axis + 1) % 3] = u * s
          q[(axis + 2) % 3] = v
          return [x + (q[0] * w) / 2, y + (q[1] * h) / 2, z + (q[2] * d) / 2]
        }
        this.sheet([[at(-1, -1), at(-1, 1)], [at(1, -1), at(1, 1)]], () => [color, kind])
      }
  }
  geometry(name: string) {
    const g = new T.BufferGeometry(), low = new T.BufferGeometry()
    for (const [key, data, n] of [['position', this.pos, 3], ['color', this.dye, 3], ['normal', this.normal, 3], ['uv', this.uv, 2]] as const) {
      const a = new T.Float32BufferAttribute(data, n)
      g.setAttribute(key, a)
      low.setAttribute(key, a)
    }
    g.setIndex(this.near)
    low.setIndex(this.far)
    g.name = low.name = name
    g.userData.detail = 24
    distantGeometry.set(g, low)
    return g
  }
}
/** Smooth curve through knots with rising x, without overshoot. */
function curve(knots: [number, number][]) {
  const slope = knots.map((_, i) => {
    if (!i || i === knots.length - 1) return 0
    const a = (knots[i][1] - knots[i - 1][1]) / (knots[i][0] - knots[i - 1][0]), b = (knots[i + 1][1] - knots[i][1]) / (knots[i + 1][0] - knots[i][0])
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  slope[0] = (knots[1][1] - knots[0][1]) / (knots[1][0] - knots[0][0])
  const e = knots.length - 1
  slope[e] = (knots[e][1] - knots[e - 1][1]) / (knots[e][0] - knots[e - 1][0])
  return (x: number) => {
    x = min(knots[e][0], max(knots[0][0], x))
    let i = 0
    while (i < e - 1 && x > knots[i + 1][0]) i++
    const h = knots[i + 1][0] - knots[i][0], t = (x - knots[i][0]) / h
    return (1 + 2 * t) * (1 - t) ** 2 * knots[i][1] + t * (1 - t) ** 2 * h * slope[i] + t * t * (3 - 2 * t) * knots[i + 1][1] + t * t * (t - 1) * h * slope[i + 1]
  }
}

export function car(color: number, id: number, taxi = false) {
  const c = new Skin()
  const hatch = id % 2 === 1, estate = !hatch && id % 4 === 2
  const L = hatch ? 2.138 : 2.298
  // One of the short ones is a crossover: taller, on larger wheels, with a dark skirt.
  const suv = id % 4 === 3, up = suv ? 0.085 : 0
  const paint: Look = [color, PAINT], dark: Look = [black, TRIM], glazed: Look = [pane, GLASS]
  // Bonnet, waist and boot along the middle of the car.
  const tail: [number, number][] = hatch || estate ? [[-L, 0.8], [-L + 0.06, 0.92], [-L + 0.3, 0.97]] : [[-L, 0.8], [-L + 0.07, 0.95], [-L + 0.3, 1.0]]
  const deck = curve([...tail, [-1.2, 0.965], [0.3, 0.945], [1.2, 0.95], [L - 0.5, 0.85], [L - 0.14, 0.735], [L, 0.62]].map(([x, y]): [number, number] => [x, y + up]))
  const taper = 0.6
  const half = (x: number) => {
    const q = max(0, (abs(x) - L + taper) / taper)
    return 0.915 * max(0, 1 - q ** (x > 0 ? 4 : 5.5)) ** 0.4
  }
  const axle = L - 0.774, hub = suv ? 0.366 : 0.347, arch = suv ? 0.405 : 0.378
  const reach = (x: number) => min(abs(x - axle), abs(x + axle))
  const sill = (x: number) => {
    const d = reach(x)
    return max(0.225 + up * 0.7 + 0.05 * max(0, (abs(x) - L + 0.5) / 0.5), d < arch ? hub + sqrt(arch * arch - d * d) : 0)
  }
  // Side of the body from the sill to the middle of the bonnet: height share and width.
  const section: [number, number][] = [[0, 0.95], [0.1, 0.982], [0.32, 1], [0.56, 1.004], [0.7, 0.992], [0.735, 0.978], [0.88, 0.952], [0.955, 0.905], [0.99, 0.82], [1.012, 0.55], [1.03, 0]]
  const width = curve(section.slice(0, 8))
  const point = (x: number, k: number, s: number): XYZ => {
    const low = sill(x), top = deck(x) - 0.03
    const [t, w] = section[k]
    const y = low + (top - low) * t
    const rim = hypot(reach(x), y - hub) - arch
    return [x, y, s * (half(x) * w + 0.02 * Math.exp(-((rim / 0.06) ** 2)) * (k < 7 ? 1 : 0))]
  }
  const lines = (fine: boolean) => {
    const x: number[] = []
    for (const s of [-1, 1]) {
      for (const q of fine ? [1, 0.995, 0.975, 0.94, 0.89, 0.82, 0.72, 0.6] : [1, 0.96, 0.84, 0.6]) x.push(s * (L - taper + q * taper))
      const n = fine ? 12 : 6
      for (let i = 0; i <= n; i++) x.push(s * axle + arch * cos((PI * i) / n))
      x.push(s * (axle - 0.5))
    }
    for (const v of fine ? [-0.6, -0.3, 0, 0.3, 0.6] : [0]) x.push(v)
    return x.sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 0.004)
  }
  for (const level of ['near', 'far'] as const) {
    c.level = level
    const xs = lines(level === 'near')
    const ks = level === 'near' ? section.map((_, k) => k) : [0, 2, 4, 6, 8, 10]
    for (const s of [-1, 1]) {
      c.sheet(xs.map((x) => ks.map((k) => point(x, k, s))), (i, j) => (suv && ks[j] < 2 ? dark : taxi && ks[j] < 7 && abs(xs[i] + xs[i + 1]) < 1.9 ? [0xe3a019, PAINT] : paint), s > 0)
      // Wheel housings and the underside stay in the dark.
      c.sheet(xs.map((x) => [point(x, 0, s), [x, sill(x), s * 0.5 * min(1, half(x))]]), () => dark, s < 0)
    }
  }
  c.level = 'both'
  c.box(black, [0, 0.3, 0], [2 * L - 0.5, 0.12, 1.1])

  // Cabin: glass, pillars and roof are one bowed shell.
  const back = hatch || estate ? -L + 0.09 : -1.72, front = 1.27
  const brow = 0.36, rear = hatch ? -L + 0.42 : estate ? -L + 0.36 : -1.02
  const roof = curve([[back, deck(back) - 0.03], [rear, hatch || estate ? 1.4 + 1.6 * up : 1.405], [rear + 0.35, 1.468 + 1.6 * up], [-0.35, 1.5 + 1.6 * up], [brow, 1.45 + 1.6 * up], [front, deck(front) - 0.03]])
  const shell = (x: number, a: number, s: number): XYZ => {
    const base = deck(x) - 0.045, h = max(0, roof(x) - base)
    const up = sin(a) ** 0.6, out = max(0, cos(a)) ** 0.42
    const zb = 0.825 - 0.05 * max(0, (abs(x) - 0.9) / 0.9)
    const z = zb * out * (1 - 0.36 * h * up)
    // Windscreen and rear window bow outwards in plan.
    const bow = x > brow ? -0.13 * ((x - brow) / (front - brow)) ** 0.5 : x < rear ? 0.09 : 0
    return [x + bow * (z / 0.8) ** 2, base + h * up + 0.012 * (1 - out) * (h > 0.2 ? 1 : 0), s * z]
  }
  for (const level of ['near', 'far'] as const) {
    c.level = level
    const fine = level === 'near'
    const stops = [back, (back + rear) / 2, rear, rear + 0.13, rear + (hatch ? 0.24 : 0.2), -0.3, -0.21, brow, 0.62, 0.72, 0.95, 1.1, front]
    if (fine) stops.push(-0.62, 0.08, 0.5, 0.84, back + 0.1)
    const xs = stops.sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > 0.02)
    const angles = (fine ? [0, 0.012, 0.09, 0.22, 0.42, 0.62, 0.74, 0.86, 1.0, 1.15, 1.35, 1.571] : [0, 0.012, 0.22, 0.62, 0.86, 1.15, 1.571])
    for (const s of [-1, 1])
      c.sheet(xs.map((x) => angles.map((a) => shell(x, a, s))), (i, j) => {
        const x = (xs[i] + xs[i + 1]) / 2, a = angles[j]
        if (a < 0.01) return dark
        const side = a < 0.61, frame = a < 0.85
        if (x > brow) return side ? (x > 0.84 ? dark : glazed) : frame ? paint : glazed
        if (x < rear) return side || frame ? paint : (hatch || estate) && x < back + 0.09 ? paint : glazed
        if (side) return x < rear + 0.13 && !hatch ? paint : x > -0.3 && x < -0.21 ? dark : x < rear + 0.13 ? paint : glazed
        return paint
      }, s > 0)
  }

  // Everything below lies on the skin or just above it.
  const onSide = (x: number, y: number, s: number, out = 0.004): XYZ => {
    const low = sill(x), top = deck(x) - 0.03
    const at = (v: number) => half(v) * width((y - low) / (top - low))
    const slope = (at(x + 0.01) - at(x - 0.01)) / 0.02, l = hypot(slope, 1)
    return [x - (slope / l) * out, y, s * (at(x) + out / l)]
  }
  const patch = (s: number, xs: number[], low: (t: number) => number, high: (t: number) => number, look: Look, out: number, rows = 2) => {
    const p = xs.map((x, i) => Array.from({ length: rows + 1 }, (_, j) => {
      const t = i / (xs.length - 1), y = low(t) + ((high(t) - low(t)) * j) / rows
      return onSide(x, y, s, out)
    }))
    c.sheet(p, () => look, s > 0 === xs[0] < xs[xs.length - 1])
  }
  const plan = (q: number) => L - taper + q * taper
  const around = (from: number, to: number, end: number, n = 7) => Array.from({ length: n }, (_, i) => end * plan(from + ((to - from) * i) / (n - 1)))
  c.level = 'both'
  for (const s of [-1, 1]) {
    // Headlamps sweep back over the wing, tail lamps wrap around the corner.
    const lamp = around(0.42, 0.962, 1), glow = around(0.42, 0.955, -1)
    patch(s, lamp, (t) => up + 0.655 - 0.055 * t, (t) => up + 0.7 + 0.05 * sin(PI * min(1, t * 0.8)) - 0.05 * t, [0x59656c, GLASS], 0.004)
    patch(s, glow, (t) => up + 0.7 - 0.01 * t, (t) => up + 0.83 - 0.02 * t, [0x7e1512, PAINT], 0.004)
    c.level = 'near'
    // Reflector and projector lens behind the cover.
    patch(s, lamp.slice(2, 6), (t) => up + 0.64 - 0.03 * t, (t) => up + 0.7 - 0.03 * t, [0xc4cdd2, TRIM], 0.0055, 1)
    patch(s, lamp.slice(3, 5), () => up + 0.636, () => up + 0.678, [0x232a30, GLASS], 0.0065, 1)
    patch(s, lamp.slice(1), (t) => up + 0.612 - 0.012 * t, (t) => up + 0.622 - 0.012 * t, [0xf2f6fa, PAINT], 0.007, 1)
    patch(s, glow.slice(1), () => up + 0.752, () => up + 0.768, [0xe8483c, PAINT], 0.007, 1)
    // Shut lines of the doors.
    for (const x of [axle - 0.47, -0.25, hatch ? -0.93 : -1.0]) {
      const y0 = max(0.27, sill(x)), y1 = deck(x) - 0.07
      for (let k = 0; k < 6; k++) {
        const a = y0 + ((y1 - y0) * k) / 6, b = y0 + ((y1 - y0) * (k + 1)) / 6
        c.sheet([[onSide(x - 0.004, a, s, 0.0015), onSide(x - 0.004, b, s, 0.0015)], [onSide(x + 0.004, a, s, 0.0015), onSide(x + 0.004, b, s, 0.0015)]], () => dark, s > 0)
      }
    }
    for (const x of [-0.12, hatch ? -0.8 : -0.88]) {
      const [, y, z] = onSide(x, 0.8 + up, s, 0.018)
      c.box(taxi ? black : color, [x, y, z], [0.19, 0.026, 0.026], PAINT)
    }
    c.level = 'both'
    // Mirrors: an egg cut flat behind.
    const egg = Array.from({ length: 7 }, (_, i) => Array.from({ length: 11 }, (_, k): XYZ => {
      const a = (i / 6) * (PI / 2), b = (k / 10) * circle
      return [0.86 + 0.12 * cos(a), up + 1.015 + 0.072 * sin(a) * sin(b), s * (0.985 + 0.115 * sin(a) * cos(b))]
    }))
    c.sheet(egg, () => [taxi ? black : color, PAINT])
    c.sheet([egg[6], egg[6].map((): XYZ => [0.862, up + 1.015, s * 0.985])], () => [0x7f939c, GLASS])
    c.box(black, [0.89, up + 0.965, s * 0.86], [0.07, 0.04, 0.13])
    // Grille, lower intake and the dark apron at the back.
    patch(s, around(0.9, 1, 1, 6), () => 0.47, () => 0.585, dark, 0.004, 1)
    patch(s, around(0.78, 1, 1, 7), () => 0.305, () => 0.4, dark, 0.004, 1)
    patch(s, around(0.6, 1, -1, 7), () => 0.29, () => 0.4, dark, 0.004, 1)
    c.level = 'near'
    for (const y of [0.495, 0.525, 0.555]) patch(s, around(0.91, 1, 1, 6), () => y, () => y + 0.009, [0x8c9498, TRIM], 0.009, 1)
    c.level = 'both'
    for (const end of [-1, 1]) wheel(c, end * axle, hub, s)
  }
  for (const [x, y] of [[L + 0.012, 0.43], [-L - 0.012, hatch || estate ? 0.62 : 0.6]]) {
    c.box(0xdedbd0, [x, y, 0], [0.016, 0.11, 0.5])
    c.level = 'near'
    c.box(0x25448a, [x + 0.002 * Math.sign(x), y, x > 0 ? 0.225 : -0.225], [0.016, 0.1, 0.045])
    // Four digits and three letters, drawn as strokes.
    for (const [k, z] of [-0.17, -0.12, -0.07, -0.02, 0.06, 0.11, 0.16].entries())
      for (const [dy, dz, h, w] of glyph(id, k)) c.box(0x222326, [x + 0.002 * Math.sign(x), y + dy, -Math.sign(x) * (z + 0.02 + dz)], [0.016, h, w])
    c.level = 'both'
  }
  // Hardly any light gets under a parked car.
  c.box(0x000000, [0, 0.012, 0], [2 * L - 0.7, 0.006, 1.46], MATT)
  if (taxi) {
    c.box(black, [-0.2, 1.52, 0], [0.24, 0.05, 0.62])
    c.box(0xf0e6c8, [-0.2, 1.6, 0], [0.17, 0.13, 0.56])
    c.box(0x3f9a55, [-0.2, 1.6, 0.31], [0.17, 0.13, 0.07])
  }
  return c.geometry('Straße / Wagen ' + id)
}

// A plate carries four digits and three consonants, drawn with seven strokes.
const strokes: [number, number, number, number][] = [
  [0.0265, 0, 0.007, 0.028],
  [0.013, 0.0125, 0.03, 0.007],
  [-0.013, 0.0125, 0.03, 0.007],
  [-0.0265, 0, 0.007, 0.028],
  [-0.013, -0.0125, 0.03, 0.007],
  [0.013, -0.0125, 0.03, 0.007],
  [0, 0, 0.007, 0.024],
]
const digits = [0b0111111, 0b0000110, 0b1011011, 0b1001111, 0b1100110, 0b1101101, 0b1111101, 0b0000111, 0b1111111, 0b1101111]
// H, L, C, J, F and P need no slanted strokes.
const consonants = [0b1110110, 0b0111000, 0b0111001, 0b0011110, 0b1110001, 0b1110011]
function glyph(id: number, k: number) {
  const chance = Math.floor(abs(sin((id + 1) * 12.99 + k * 78.23) * 43758.5))
  const lit = k < 4 ? digits[chance % 10] : consonants[chance % 6]
  return strokes.filter((_, i) => (lit >> i) & 1)
}
function wheel(c: Skin, x: number, y: number, s: number) {
  const ring = (n: number, line: [number, number][], look: (j: number) => Look) =>
    c.sheet(Array.from({ length: n + 1 }, (_, i) => line.map(([r, z]): XYZ => [x + r * cos((i * circle) / n), y + r * sin((i * circle) / n), s * z])), (_, j) => look(j), s > 0)
  const tyre: [number, number][] = [[0.215, 0.862], [0.24, 0.878], [0.3, 0.88], [0.326, 0.868], [0.334, 0.845], [0.334, 0.69], [0.31, 0.665]]
  const rim: [number, number][] = [[0, 0.8], [0.19, 0.79], [0.2, 0.858], [0.215, 0.866]]
  for (const level of ['near', 'far'] as const) {
    c.level = level
    const fine = level === 'near'
    ring(fine ? 32 : 14, fine ? tyre : [tyre[0], tyre[2], tyre[4], tyre[5]], () => [0x1b1b1d, TRIM])
    ring(fine ? 32 : 14, rim, (j) => (j ? [0x9da1a3, TRIM] : [0x26282b, TRIM]))
  }
  c.level = 'both'
  // Five forked spokes, slightly dished.
  for (let k = 0; k < 5; k++)
    for (const f of [-1, 1]) {
      const a = (k * circle) / 5
      const at = (r: number, off: number, z: number): XYZ => [x + r * cos(a) - off * sin(a), y + r * sin(a) + off * cos(a), s * z]
      const inner = f * 0.017, outer = f * 0.055
      c.sheet([[at(0.02, inner - 0.017, 0.84), at(0.02, inner + 0.017, 0.84)], [at(0.12, (inner + outer) / 2 - 0.013, 0.853), at(0.12, (inner + outer) / 2 + 0.013, 0.853)], [at(0.2, outer - 0.015, 0.86), at(0.2, outer + 0.015, 0.86)]], () => [0xb4b8ba, TRIM], s < 0)
    }
  c.level = 'near'
  ring(12, [[0, 0.862], [0.03, 0.86], [0.036, 0.845]], () => [0x585c5f, TRIM])
  c.level = 'both'
}
