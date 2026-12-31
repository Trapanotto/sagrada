import { piece } from './pieces'
import * as T from 'three'
import { walks } from './levels'
import { circle, seed, vec, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { Masonry, type RGB } from './masonry'

const { sin, cos, PI, pow, min, max } = Math

// Montjuïc stone is not one colour. The central towers use a mixed palette of
// ochre, grey and rose. Their fins are pale lilac granite, on Mary's tower blue.
const sandstone: RGB = [1, 1, 1]
const lilac: RGB = [1.86, 1.76, 1.7]
const azure: RGB = [0.72, 0.98, 1.27]

export type Tower = { x: number; z: number; foot: number; top: number }

/**
 * A bell tower of the Nativity or Passion front: a coursed shaft with small
 * spiral lights, a ring of tall arches, and above it twelve ribs with rows of
 * sloping slabs that throw the sound of the bells down to the street.
 */
export function bellTower(top: number, gap?: [number, number], foot = 26, [arcade, belfry] = [43.5, 54.8]) {
  const wall = new Masonry(),
    dark = new Masonry()
  const radius = (y: number) => {
    const t = Math.max(0, (y - foot) / (top - foot))
    return 4.2 * (1 - 0.04 * t - 0.42 * pow(t, 2.3))
  }
  const point = (a: number, y: number, out = 0): XYZ => {
    const r = radius(y) + out
    return [r * sin(a), y, r * cos(a)]
  }
  const open = (y: number) => !!gap && y > gap[0] - 0.01 && y < gap[1] + 0.01
  const bay = circle / 12

  // A moulding finishes the foot, where the drum leaves the roof.
  const base: [number, number][] = [[foot + 0.75, 0], [foot + 0.6, 0.22], [foot + 0.1, 0.28], [foot - 0.15, 0.12], [foot - 0.3, -1]]
  for (let j = 0; j + 1 < base.length; j++)
    for (let i = 0; i < 48; i++) {
      const a = (i * circle) / 48,
        b = ((i + 1) * circle) / 48
      const [y0, r0] = base[j + 1],
        [y1, r1] = base[j]
      wall.quad(point(a, y0, r0), point(b, y0, r0), point(b, y1, r1), point(a, y1, r1), 1)
    }

  // Lower shaft. Two rising lines of narrow lights follow the stairs inside.
  const sides = 48
  const rows: number[] = []
  for (let y = foot; y < arcade; y += 0.95) rows.push(y)
  rows.push(arcade)
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < sides; i++) {
      const a = (i * circle) / sides,
        b = ((i + 1) * circle) / sides
      // No lights below the church roof, they would hang in the nave as black boxes.
      const light = rows[j] > 31 && j % 3 === 1 && (i - j * 2 + 96) % 16 === 0
      if (!light) {
        wall.quad(point(a, rows[j]), point(b, rows[j]), point(b, rows[j + 1]), point(a, rows[j + 1]))
        continue
      }
      const outer: XYZ[] = [
        point(a, rows[j]),
        point(b, rows[j]),
        point(b, rows[j + 1]),
        point(a, rows[j + 1]),
      ]
      const m = (a + b) / 2,
        w = (b - a) * 0.24
      const inner = (d: number): XYZ[] => [
        point(m - w, rows[j] + 0.05, d),
        point(m + w, rows[j] + 0.05, d),
        point(m + w * 0.8, rows[j + 1] - 0.05, d),
        point(m - w * 0.8, rows[j + 1] - 0.05, d),
      ]
      const front = inner(0.03),
        back = inner(-0.5)
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4
        wall.quad(outer[k], outer[n], front[n], front[k])
        wall.quad(front[k], front[n], back[n], back[k], [0.9, 0.9, 0.35, 0.35])
      }
      dark.quad(back[0], back[1], back[2], back[3])
    }

  // String course, corbelled out in three steps.
  const ring = (y: number, h: number, out: number) => {
    if (open(y)) return
    const n = 36
    for (let i = 0; i < n; i++) {
      const a = (i * circle) / n,
        b = ((i + 1) * circle) / n
      wall.quad(point(a, y, out), point(b, y, out), point(b, y + h, out * 0.9), point(a, y + h, out * 0.9), 1.05)
      wall.quad(point(a, y, 0), point(b, y, 0), point(b, y, out), point(a, y, out), 0.62)
      wall.quad(point(a, y + h, out * 0.9), point(b, y + h, out * 0.9), point(b, y + h, 0), point(a, y + h, 0), 1.1)
    }
  }
  ring(arcade - 0.75, 0.26, 0.14)
  ring(arcade - 0.45, 0.3, 0.27)
  // A sill closes the floor between the drum and the shafts that rise from it.
  if (!open(arcade))
    for (let i = 0; i < 36; i++) {
      const a = (i * circle) / 36,
        b = ((i + 1) * circle) / 36
      wall.quad(point(a, arcade - 0.13, 0.25), point(b, arcade - 0.13, 0.25), point(b, arcade + 0.02, -0.86), point(a, arcade + 0.02, -0.86), [0.95, 0.95, 0.5, 0.5])
    }

  // Pier: a rounded shaft in front of the drum. Its faces turn into the slots.
  const pier = (a: number, y0: number, y1: number, half: number, out: number, sections: number) => {
    const profile: [number, number][] = [
      [-half, -0.82],
      ...Array.from({ length: 9 }, (_, i): [number, number] => {
        const a = PI * (1 - i / 8)
        return [half * 1.02 * cos(a), -0.06 + (out + 0.06) * sin(a) ** 0.8]
      }),
      [half, -0.82],
    ]
    for (let k = 0; k < sections; k++) {
      const p = y0 + ((y1 - y0) * k) / sections,
        q = y0 + ((y1 - y0) * (k + 1)) / sections
      // Ribs also stand before the open chamber, except where the bridge enters.
      if (open((p + q) / 2) && (y0 < belfry || cos(a + bay / 2) > 0.6)) continue
      for (let i = 0; i + 1 < profile.length; i++) {
        const [u, d] = profile[i],
          [v, e] = profile[i + 1]
        const shade = (o: number) => (o < -0.5 ? 0.3 : 1)
        wall.quad(point(a + u, p, d), point(a + v, p, e), point(a + v, q, e), point(a + u, q, d), [
          shade(d),
          shade(e),
          shade(e),
          shade(d),
        ])
      }
    }
  }
  const slot = (a: number, y0: number, y1: number, half: number, into = dark, shade = 1) => {
    const n = max(1, Math.round((y1 - y0) / 2.4))
    for (let k = 0; k < n; k++) {
      const p = y0 + ((y1 - y0) * k) / n,
        q = y0 + ((y1 - y0) * (k + 1)) / n
      if (open((p + q) / 2)) continue
      into.quad(point(a - half, p, -0.8), point(a + half, p, -0.8), point(a + half, q, -0.8), point(a - half, q, -0.8), shade)
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = i * bay,
      gapAt = a + bay / 2
    // Arcade with a parabolic head above each opening.
    const w = bay * 0.27,
      s = bay / 2 - w
    pier(a, arcade, belfry - 1.9, w, 0.2, 5)
    // The low openings are bricked up behind. The wall lies in their shade.
    slot(gapAt, arcade, belfry, s, wall, 0.3)
    for (let k = 0; k < 6; k++) {
      const u0 = -1 + k / 3,
        u1 = -1 + (k + 1) / 3
      const rise = (u: number) => belfry - 1.95 + 1.3 * (1 - u * u)
      const A = gapAt + u0 * s,
        B = gapAt + u1 * s
      wall.quad(point(A, rise(u0), 0.05), point(B, rise(u1), 0.05), point(B, belfry, 0.05), point(A, belfry, 0.05))
      wall.quad(point(A, rise(u0), -0.8), point(B, rise(u1), -0.8), point(B, rise(u1), 0.05), point(A, rise(u0), 0.05), [
        0.3, 0.3, 0.8, 0.8,
      ])
    }
    wall.quad(
      point(a - w, belfry - 1.95, 0.05),
      point(a + w, belfry - 1.95, 0.05),
      point(a + w, belfry, 0.05),
      point(a - w, belfry, 0.05),
    )
    // Ribs and louvres.
    const half = bay * 0.215
    const sections = Math.round((top - belfry) / 2.2)
    pier(a, belfry, top, half, 0.21, sections)
    slot(gapAt, belfry, top, bay / 2 - half)
    const edge = bay / 2 - half * 0.96
    let y = belfry + 0.5
    let nth = 0
    while (y < top - 1) {
      const t = (y - belfry) / (top - belfry)
      const step = 1.72 - 0.62 * t
      const lip = 0.12,
        drop = 0.56 - 0.12 * t
      const thick = 0.27
      if (!open(y)) {
        const l = gapAt - edge,
          r = gapAt + edge
        const back = -0.78
        // The top slopes outwards and down, the underside stays in shadow.
        wall.quad(point(l, y - drop, lip), point(r, y - drop, lip), point(r, y, back), point(l, y, back), [
          1.08, 1.08, 0.42, 0.42,
        ])
        wall.quad(
          point(l, y - drop - thick, lip),
          point(r, y - drop - thick, lip),
          point(r, y - drop, lip),
          point(l, y - drop, lip),
          1.04,
        )
        wall.quad(
          point(l, y - thick, back),
          point(r, y - thick, back),
          point(r, y - drop - thick, lip),
          point(l, y - drop - thick, lip),
          [0.18, 0.18, 0.5, 0.5],
        )
        // Every third course binds the ribs together with a flush block.
        if (nth % 4 === 3)
          wall.quad(
            point(l, y - drop, 0.1),
            point(r, y - drop, 0.1),
            point(r, y - drop + 0.42, 0.1),
            point(l, y - drop + 0.42, 0.1),
            0.94,
          )
      }
      nth++
      y += step
    }
  }
  ring(belfry - 0.2, 0.34, 0.24)
  ring(top - 0.7, 0.35, 0.3)
  ring(top - 0.35, 0.35, 0.42)
  for (let i = 0; i < 24; i++) {
    const a = (i * circle) / 24,
      b = ((i + 1) * circle) / 24
    wall.quad(point(a, top, 0.38), point(b, top, 0.38), [0, top + 0.2, 0], [0, top + 0.2, 0])
  }
  // The bridge leaves the drum open. Close the rims above and below it.
  if (gap)
    for (const y of gap)
      for (let i = 0; i < 36; i++) {
        const a = (i * circle) / 36,
          b = ((i + 1) * circle) / 36
        wall.quad(point(a, y, 0.24), point(b, y, 0.24), point(b, y, -0.85), point(a, y, -0.85), 0.8)
      }
  return { wall: wall.geometry('Glockenturm / Mauerwerk'), dark: dark.geometry('Glockenturm / Tiefe') }
}

/** Rounded foot of a bell tower in front of the transept wall. */
export function towerFoot(from: number) {
  const c = new Masonry()
  const top = 30.5
  const radius = (y: number) => 4.98 - 0.4 * pow(y / top, 6)
  const n = 10,
    rows = 24
  const at = (i: number, j: number): XYZ => {
    // Only the part that stands in front of the wall.
    const a = (i / n - 0.5) * 2 * Math.acos(4.45 / 4.98),
      y = from + ((top - from) * j) / rows
    return [radius(y) * sin(a), y, radius(y) * cos(a)]
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) c.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), 0.96)
  return c.geometry('Glockenturm / Fuß')
}
/** Rings of stone carry the half of a corner tower that stands out over the side wall. */
export function towerCorbel(top: number) {
  const c = new Masonry()
  const n = 28
  const line: [number, number][] = [[top + 0.1, 4.34], [top - 0.3, 4.34], [top - 0.42, 4.05], [top - 0.95, 3.55], [top - 1.05, 3.62], [top - 1.3, 3.55], [top - 1.4, 3.2], [top - 1.95, 2.65], [top - 2.05, 2.72], [top - 2.3, 2.62], [top - 2.75, 1.7]]
  const at = (i: number, j: number): XYZ => {
    const a = (i / n - 0.5) * PI
    return [line[j][1] * sin(a), line[j][0], line[j][1] * cos(a)]
  }
  for (let j = 0; j + 1 < line.length; j++)
    for (let i = 0; i < n; i++) c.quad(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), 0.96)
  return c.geometry('Glockenturm / Konsole')
}
/** Coursed wall between the feet of the towers, just in front of the transept wall. */
export function towerCurtain() {
  const c = new Masonry()
  for (let i = 0; i < 12; i++) {
    const a = -15.3 + i * 2.55,
      b = a + 2.55
    c.quad([a, 13.4, 0.74], [b, 13.4, 0.74], [b, 30.6, 0.74], [a, 30.6, 0.74], [0.42, 0.42, 0.72, 0.72])
    c.quad([a, 30.6, 0.74], [b, 30.6, 0.74], [b, 30.6, -0.6], [a, 30.6, -0.6], 0.8)
    // Two weathered courses close the wall below the round towers.
    c.quad([a, 29.62, 0.74], [b, 29.62, 0.74], [b, 29.78, 0.98], [a, 29.78, 0.98], 0.5)
    c.quad([a, 29.78, 0.98], [b, 29.78, 0.98], [b, 30.12, 0.98], [a, 30.12, 0.98], 0.95)
    c.quad([a, 30.12, 0.98], [b, 30.12, 0.98], [b, 30.6, 0.74], [a, 30.6, 0.74], 1.05)
  }
  return c.geometry('Glockentürme / Zwischenwand')
}
type Lattice = {
  sides: number
  /** Radius of the corners at a given height. */
  radius: (y: number) => number
  foot: number
  top: number
  fin: RGB
  turn: number
  tint: RGB
  /** Footways that meet the tower at these heights, and the sides they come from. */
  doors?: { heights: number[]; at: (side: number) => boolean }
}
/** A faceted central tower. Every storey is one tensioned stone panel per side. */
export function latticeTower({ sides, radius, foot, top, fin, turn, tint, doors }: Lattice, name: string) {
  const wall = new Masonry(),
    trim = new Masonry(),
    dark = new Masonry()
  wall.tint = tint
  trim.tint = fin
  dark.tint = [0.4, 0.62, 0.9]
  const rand = seed(8123 + sides * 31)
  const heights = [foot]
  while (heights[heights.length - 1] < top - 0.6) {
    const y = heights[heights.length - 1]
    const width = 2 * radius(y) * sin(PI / sides)
    const h = T.MathUtils.clamp(width * 1.02, 1.6, 4.9)
    heights.push(y + h > top - 1 ? top : y + h)
  }
  // A storey begins on every footway and is tall enough for a door. Those below share the difference.
  let last = 0
  for (const floor of doors?.heights ?? []) {
    const at = heights.reduce((best, y, i) => (Math.abs(y - floor) < Math.abs(heights[best] - floor) ? i : best), 0)
    const from = heights[last],
      ratio = (floor - from) / (heights[at] - from)
    for (let i = last + 1; i <= at; i++) heights[i] = from + (heights[i] - from) * ratio
    while (heights[at + 1] < floor + 2.75) heights.splice(at + 1, 1)
    last = at
  }
  const step = circle / sides
  for (let k = 0; k + 1 < heights.length; k++) {
    const y0 = heights[k],
      y1 = heights[k + 1],
      h = y1 - y0
    // Each panel leans in a little more than the outline. Its foot forms a ledge.
    const r0 = radius(y0) + 0.17,
      r1 = radius(y1) - 0.02
    const next = k + 2 < heights.length ? radius(y1) + 0.17 : r1
    for (let i = 0; i < sides; i++) {
      const a = turn + i * step,
        b = a + step,
        m = (a + b) / 2
      const normal = vec(sin(m), 0, cos(m)),
        side = vec(cos(m), 0, -sin(m))
      const f0 = r0 * cos(step / 2),
        f1 = r1 * cos(step / 2)
      const w0 = r0 * sin(step / 2),
        w1 = r1 * sin(step / 2)
      const place = (u: number, v: number, d = 0): XYZ => {
        const f = f0 + (f1 - f0) * v + d
        return [normal.x * f + side.x * u, y0 + v * h, normal.z * f + side.z * u]
      }
      const width = (v: number) => w0 + (w1 - w0) * v
      // Interlocking triangles: up, down, up on one storey, inverted on the next.
      const holes: [number, number][][] = []
      const odd = (k + (sides === 12 ? 0 : i)) % 2 === 1
      const wide = width(0.5)
      for (const s of [-1, 0, 1]) {
        const c = s * wide * 0.36
        const up = (s === 0) === odd
        const w = wide * 0.165
        const [lo, hi] = up ? [0.08, 0.66] : [0.33, 0.93]
        holes.push(
          up
            ? [
                [c - w, lo],
                [c + w, lo],
                [c + s * w * 0.1, hi],
              ]
            : [
                [c - s * w * 0.1, lo],
                [c + w, hi],
                [c - w, hi],
              ],
        )
      }
      const door = !!doors?.at(i) && doors.heights.includes(y0)
      if (door) holes.length = 0
      // The doorway is an upright gable like the openings around it.
      const jamb: [number, number][] = [
        [-0.52, 0],
        [-0.46, 1.95 / h],
        [0, 2.5 / h],
        [0.46, 1.95 / h],
        [0.52, 0],
      ]
      const outline = [
        new T.Vector2(-w0, 0),
        ...(door ? jamb.map(([u, v]) => new T.Vector2(u, v * h)) : []),
        new T.Vector2(w0, 0),
        new T.Vector2(w1, h),
        new T.Vector2(-w1, h),
      ]
      const cut = holes.map((hole) => hole.map(([u, v]) => new T.Vector2(u, v * h)))
      const flat = [...outline, ...cut.flat()]
      const shade = 0.9 + 0.2 * rand()
      const first = wall.xyz.length / 3
      for (const p of flat) wall.vertex(place(p.x, p.y / h), p.x + i * 9.7 + k * 3.1, p.y + y0, shade)
      for (const [p, q, r] of T.ShapeUtils.triangulateShape(outline, cut)) wall.triangle(first + p, first + q, first + r)
      const depth = min(0.62, wide * 0.34)
      for (const hole of holes) {
        for (let j = 0; j < 3; j++) {
          const p = hole[j],
            q = hole[(j + 1) % 3]
          wall.quad(place(...p), place(...q), place(q[0], q[1], -depth), place(p[0], p[1], -depth), [
            0.94, 0.94, 0.5, 0.5,
          ])
        }
        const back = hole.map(([u, v]) => place(u, v, -depth * 0.94))
        const o = dark.xyz.length / 3
        back.forEach((p, j) => dark.vertex(p, hole[j][0], p[1]))
        dark.triangle(o, o + 1, o + 2)
      }
      if (door) {
        const deep = -1.7
        for (let j = 0; j < 4; j++)
          wall.quad(place(...jamb[j]), place(...jamb[j + 1]), place(...jamb[j + 1], deep), place(...jamb[j], deep), [
            0.9, 0.9, 0.42, 0.42,
          ])
        wall.quad(place(...jamb[4], 0.2), place(...jamb[0], 0.2), place(...jamb[0], deep), place(...jamb[4], deep), 0.7)
        // Stone surround, and a dark door at the end of the passage.
        const rim: [number, number][] = [
          [-0.76, 0],
          [-0.69, 2.04 / h],
          [0, 2.74 / h],
          [0.69, 2.04 / h],
          [0.76, 0],
        ]
        for (let j = 0; j < 4; j++) {
          const [a, b, c, d] = [jamb[j], jamb[j + 1], rim[j + 1], rim[j]]
          trim.quad(place(...a, 0.16), place(...b, 0.16), place(...c, 0.13), place(...d, 0.13), 0.95)
          trim.quad(place(...d, 0.13), place(...c, 0.13), place(...c, -0.05), place(...d, -0.05), 0.8)
          trim.quad(place(...a, 0.16), place(...b, 0.16), place(...b, -0.02), place(...a, -0.02), 0.7)
        }
        const o = dark.xyz.length / 3
        jamb.forEach((q) => dark.vertex(place(...q, deep + 0.02), q[0], q[1] * h, 0.35))
        for (const j of [1, 2, 3]) dark.triangle(o, o + j, o + j + 1)
      }
      // Ledge above the panel.
      if (next > r1)
        wall.quad(
          place(-w1, 1),
          place(w1, 1),
          [normal.x * next * cos(step / 2) + side.x * w1, y1, normal.z * next * cos(step / 2) + side.z * w1],
          [normal.x * next * cos(step / 2) - side.x * w1, y1, normal.z * next * cos(step / 2) - side.z * w1],
          0.55,
        )
      // Small pointed drips between the openings.
      if (wide > 0.7 && !door)
        for (const s of [-0.5, 0.5]) {
          const u = s * wide * 1.24
          trim.bar(place(u, 0.05, 0.02), place(u, 0.24, 0.11), wide * 0.035, 0.13, side, 0.72, 0.2)
        }
      // Fin along the corner. The foot stands proud and the head dies into the wall.
      const out = vec(sin(a), 0, cos(a)),
        across = vec(cos(a), 0, -sin(a))
      const thick = min(0.36, 0.1 + wide * 0.13)
      const at = (r: number, y: number, s: number): XYZ => [
        out.x * r + across.x * s * thick,
        y,
        out.z * r + across.z * s * thick,
      ]
      const foot = r0 + 0.17 + wide * 0.13,
        head = r1 + 0.1
      const tone = 0.93 + 0.14 * rand()
      const low = y0 - h * 0.06
      trim.quad(at(foot, low, -0.8), at(foot, low, 0.8), at(head, y1, 0.55), at(head, y1, -0.55), tone)
      for (const s of [-1, 1])
        trim.quad(
          at(foot, low, 0.8 * s),
          at(r0 - 0.4, low, s),
          at(r1 - 0.4, y1, 0.8 * s),
          at(head, y1, 0.55 * s),
          tone * 0.93,
        )
      trim.quad(at(foot, low, -0.8), at(foot, low, 0.8), at(r0 - 0.4, low, 1), at(r0 - 0.4, low, -1), tone * 0.7)
      trim.quad(at(head, y1, -0.55), at(head, y1, 0.55), at(r1 - 0.4, y1, 0.8), at(r1 - 0.4, y1, -0.8), tone)
    }
  }
  return {
    wall: wall.geometry(name + ' / Tafeln', 12),
    trim: trim.geometry(name + ' / Grate', 12),
    dark: dark.geometry(name + ' / Fenster', 12),
  }
}
export { sandstone, lilac, azure }

const curve = (foot: number, top: number, r0: number, r1: number, bow: number) => (y: number) => {
  const t = T.MathUtils.clamp((y - foot) / (top - foot), 0, 1)
  return r0 + (r1 - r0) * pow(t, bow)
}
const outlines: Record<string, Lattice> = {
  'Turm Jesu Christi': {
    sides: 12,
    radius: curve(56, 142.5, 9.35, 2.75, 1.52),
    foot: 56,
    top: 142.5,
    fin: lilac,
    turn: 0,
    tint: sandstone,
    doors: { heights: walks, at: (i) => i % 3 === 1 },
  },
  'Turm der Jungfrau Maria': {
    sides: 12,
    radius: curve(56, 118, 7.5, 2.5, 1.7),
    foot: 56,
    top: 118,
    fin: azure,
    turn: PI / 12,
    tint: [1.04, 1, 0.96],
  },
  'Turm eines Evangelisten': {
    sides: 8,
    radius: curve(43, 124, 4.7, 1.05, 1.62),
    foot: 43,
    top: 124,
    fin: lilac,
    turn: PI / 8,
    tint: [0.98, 1, 1.02],
    doors: { heights: walks, at: (i) => i === 0 },
  },
}
export const lattices = Object.keys(outlines)
export const lattice = (name: string) => latticeTower(outlines[name], name)

export function latticeTowers(f: Fabric, m: Palette) {
  for (const name of lattices) {
    const { wall, trim, dark } = piece<{ wall: T.BufferGeometry; trim: T.BufferGeometry; dark: T.BufferGeometry }>('lattice/' + name)
    const places = name.endsWith('Christi')
      ? [[0, -60]]
      : name.endsWith('Maria')
        ? [[0, -81]]
        : [-1, 1].flatMap((s) => [-1, 1].map((t) => [10 * s, -60 + 10 * t]))
    f.atStage(name.endsWith('Christi') ? 2026 : name.endsWith('Maria') ? 2021 : 2023, () => {
      for (const [x, z] of places) {
        // The door of each evangelist faces the tower of Jesus Christ.
        const yaw = x ? Math.atan2(-x, -60 - z) - PI / 4 : 0
        f.add(m.strata, wall, [x, 0, z], [1, 1, 1], yaw)
        f.add(m.granito, trim, [x, 0, z], [1, 1, 1], yaw)
        f.add(m.pane, dark, [x, 0, z], [1, 1, 1], yaw)
      }
    })
  }
}
