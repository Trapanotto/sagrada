import * as T from 'three'
import { District } from './districts'
import type { Ground, Point } from './ground'
import { circle, type XYZ } from './fabric'

const { atan2, sin, cos, hypot, round } = Math
const [basalt, bronze, brass, shade, silver, bone, larch, lobby, aqua, light] = [
  0x524f49, 0x8a6549, 0xc89560, 0x283138, 0x859aa2, 0xd7d5c7, 0xb78863, 0x314856, 0x4e7d91, 0xffe4ae,
].map((c) => new T.Color(c))

// Use the same local footprint for the glass line and ground collision.
// The edge frame's positive depth faces the street.
function edge(g: District, a: Point, b: Point) {
  const width = hypot(b[0] - a[0], b[1] - a[1])
  const u = (b[0] - a[0]) / width,
    v = (b[1] - a[1]) / width
  const yaw = atan2(v, u)
  const pt = (x: number, y: number, depth: number): XYZ => [
    a[0] + x * u + depth * v,
    y,
    a[1] + x * v - depth * u,
  ]
  function beam(x: number, y: number, t: number, w: number, h: number, d: number, c: T.Color) {
    const [px, , pz] = pt(x, y, t)
    g.building(px, pz, w / 2, d / 2, y, h + y, c, c, yaw, 0, false)
    // District roof blocks normally have no bottom; the soffit is visible here.
    if (y > 1.8)
      g.quad(
        pt(x - w / 2, y, t + d / 2),
        pt(x + w / 2, y, t + d / 2),
        pt(x + w / 2, y, t - d / 2),
        pt(x - w / 2, y, t - d / 2),
        c,
      )
  }
  return { width, pt, beam }
}

// Chamfered curtain wall, double-height entrance, alternating projecting
// sun fins. The soffit extends over the pavement at the doors.
function gallery(g: District, w: number, d: number, h: number, cut: number, hotel = false) {
  const outline: Point[] = [
    [-w + cut, -d],
    [w - cut, -d],
    [w, -d + cut],
    [w, d - cut],
    [w - cut, d],
    [-w + cut, d],
    [-w, d - cut],
    [-w, -d + cut],
  ]
  g.footprints.shapes.push(outline)
  const trim = hotel ? silver : bronze
  const cap = hotel ? bone : brass
  const top = Math.min(6.24, h - 0.46)
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i],
      b = outline[(i + 1) % outline.length]
    const { width, pt, beam } = edge(g, a, b)
    const half = width / 2
    const entrance = width > 12 && i % 2 === 0
    const bays = Math.max(2, 2 * round(width / 3.36))
    const step = width / bays
    // Continuous coordinates across an entire wall for the view-dependent
    // lobby projection, including the double doors in the middle.
    const k = g.vertex(pt(0, top, 0), lobby, -1, 0)
    g.vertex(pt(width, top, 0), lobby, -1, width)
    g.vertex(pt(width, -0.21, 0), lobby, -1, width)
    g.vertex(pt(0, -0.21, 0), lobby, -1, 0)
    g.idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
    g.face(pt(0, h, 0), [0, h, 0], pt(width, h, 0), silver)
    beam(half, -0.22, 0.027, width, 0.32, 0.134, basalt)
    beam(half, 3.14, 0.066, width, 0.085, 0.156, shade)
    beam(half, top - 0.27, 0.094, width, 0.31, 0.23, shade)
    beam(half, h - 0.42, 0.058, width + 0.15, 0.43, 0.67, trim)
    beam(half, h - 0.19, 0.174, width + 0.24, 0.134, 0.71, cap)
    if (h > top + 0.6) {
      g.wall(a, b, top, h - 0.36, aqua, 4)
      for (let y = top; y < h - 0.55; y += 3.425) beam(half, y, 0.083, width + 0.17, 0.28, 0.48, trim)
    }
    for (let j = 0; j < bays; j++) {
      const x = step * j
      const fin = j % 3 === 0 && (!entrance || Math.abs(x - half) > 3.45)
      beam(x, -0.15, 0.041, 0.098, top + 0.15, 0.18, shade)
      if (fin) {
        beam(x, 0.01, 0.188, 0.14, h - 0.29, 0.31, trim)
        beam(x, 0.18, 0.339, 0.091, h - 0.57, 0.044, cap)
      } else if (h > top + 0.6) beam(x, top, 0.066, 0.083, h - top - 0.33, 0.19, silver)
    }
    if (!entrance) continue
    for (const side of [-1, 1]) {
      beam(half + side * step, -0.12, 0.126, 0.183, 3.462, 0.267, trim)
      beam(half + side * 0.19, 0.91, 0.222, 0.049, 0.96, 0.052, cap)
      for (const y of [1, 1.74]) beam(half + side * 0.19, y, 0.143, 0.044, 0.048, 0.16, trim)
    }
    beam(half, 3.22, 1.42, 6.85, 0.22, 3.04, shade)
    beam(half, 3.286, 2.95, 6.94, 0.146, 0.115, cap)
    for (let j = -5; j <= 5; j++) {
      beam(half + j * 0.57, 3.147, 1.51, 0.084, 0.085, 2.63, trim)
      if (j % 2) beam(half + j * 0.57, 3.136, 2.43, 0.045, 0.013, 0.63, light)
    }
  }
}

// A pair of open crescents. The mast feet fit inside the former service
// kiosks, leaving the entrance approach and the western wing unobstructed.
function arcade(g: District) {
  const pos = (i: number, r = 47): Point => [r * cos((circle * i) / 22), r * sin((circle * i) / 22)]
  for (const [first, last] of [
    [12, 16],
    [17, 28],
  ]) {
    for (let j = first; j <= last; j++) {
      const [x, z] = pos(j)
      const yaw = (j * circle) / 22
      g.building(x, z, 0.59, 0.59, -0.2, 0.41, basalt, silver, yaw, 0, true)
      g.building(x, z, 0.292, 0.292, 0.404, 5.56, shade, bronze, yaw, 0, false)
      g.building(x, z, 0.34, 0.34, 0.42, 0.59, brass, bronze, yaw, 0, false)
      // A splayed capital and two angled ties support each blade of the roof.
      for (const side of [-1, 1]) {
        const u = cos(yaw) * side,
          v = sin(yaw) * side
        g.building(x + u * 0.303, z + v * 0.303, 0.037, 0.13, 0.53, 4.02, brass, brass, yaw, 0, false)
        const p = (s: number, y: number, t: number): XYZ => [x + u * s - v * t, y, z + v * s + u * t]
        for (const t of [-0.123, 0.123])
          g.quad(p(0.24, 3.7, t), p(0.24, 4.06, t), p(2.15, 5.56, t), p(1.89, 5.56, t), bronze)
        g.quad(p(0.24, 3.7, -0.123), p(1.89, 5.56, -0.123), p(1.89, 5.56, 0.123), p(0.24, 3.7, 0.123), brass)
      }
    }
    // Bent fascia segments and narrow timber battens all share their exact
    // angular cuts so no daylight leaks through the support ring.
    for (let i = first * 4 - 1; i < last * 4 + 1; i++) {
      const p = (r: number, y: number, end = 0): XYZ => {
        const [x, z] = pos((i + end) / 4, r)
        return [x, y, z]
      }
      const band = (r: number, y: number, R: number, Y: number, c: T.Color) =>
        g.quad(p(r, y), p(r, y, 1), p(R, Y, 1), p(R, Y), c)
      band(44.65, 5.53, 49.35, 5.53, shade)
      band(49.35, 5.84, 44.65, 5.84, silver)
      for (const r of [44.65, 49.35]) {
        band(r, 5.84, r, 5.48, bronze)
        const lip = r + (r < 47 ? -0.04 : 0.04)
        band(lip, 5.82, lip, 5.73, brass)
      }
      for (let j = 0; j < 16; j++) {
        const r = 44.7 + j * 0.29
        band(r, 5.47, r + 0.236, 5.47, j === 2 || j === 13 ? light : larch)
        band(r, 5.53, r, 5.47, bronze)
      }
      for (const end of [0, 1])
        if (i + end === first * 4 - 1 || i + end === last * 4 + 1)
          g.quad(p(44.65, 5.48, end), p(49.35, 5.48, end), p(49.35, 5.84, end), p(44.65, 5.84, end), bronze)
    }
  }
}

// A swept, lenticular sail with a fixed leading edge. The opposite edge
// rolls into the crown while the fins follow the changing floor plates.
function sail(g: District) {
  const floors = 27,
    segments = 12
  const point = (side: number, j: number, level: number, out = 0): XYZ => {
    const t = level / floors,
      q = j / segments
    const depth = (1 - 0.44 * t * t) * (9.6 + 6.03 * sin(q * Math.PI))
    const tail = -49 + 79 * Math.pow(t, 2.54)
    return [tail + (47 - tail) * q, 8 + level * 3.62, side * (depth + out)]
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < segments; j++) {
      const p = (l: number, end = 0, out = 0) => point(side, j + end, l, out)
      for (let k = 0; k < floors; k++) {
        const c = k % 7 === 0 ? lobby : aqua
        g.quad(p(k + 1), p(k + 1, 1), p(k, 1), p(k), c, 4)
        g.quad(
          p(k + 0.096, 0, 0.17),
          p(k + 0.096, 1, 0.17),
          p(k, 1, 0.17),
          p(k, 0, 0.17),
          k % 7 === 0 ? bone : silver,
        )
        if (j % 2 === 0) g.quad(p(k, 0, 0.045), p(k + 1, 0, 0.045), p(k + 1, 0, 0.32), p(k, 0, 0.32), silver)
      }
      g.quad(
        p(floors, 0, 0.24),
        p(floors, 1, 0.24),
        p(floors - 0.37, 1, 0.24),
        p(floors - 0.37, 0, 0.24),
        bone,
      )
    }
  }
  for (const j of [0, segments]) {
    const sign = j === 0 ? -1 : 1
    const end = (k: number, frac: number, out = 0): XYZ => {
      const [x, y, z] = point(1, j, k)
      return [x + sign * out, y, z * frac]
    }
    for (let k = 0; k < floors; k++) {
      g.quad(end(k + 1, -1), end(k + 1, 1), end(k, 1), end(k, -1), aqua, 4)
      g.quad(end(k + 0.102, -1, 0.21), end(k + 0.102, 1, 0.21), end(k, 1, 0.21), end(k, -1, 0.21), silver)
      for (const t of [-1, -0.5, 0, 0.5, 1]) {
        const w = Math.abs(t) === 1 ? 0.047 : 0.011
        g.quad(
          end(k, t - w, 0.264),
          end(k, t + w, 0.264),
          end(k + 1, t + w, 0.264),
          end(k + 1, t - w, 0.264),
          bone,
        )
      }
    }
    g.quad(
      end(floors, -1, 0.27),
      end(floors, 1, 0.27),
      end(floors - 0.39, 1, 0.27),
      end(floors - 0.39, -1, 0.27),
      bone,
    )
  }
  for (let j = 0; j < segments; j++)
    g.quad(
      point(-1, j, floors),
      point(1, j, floors),
      point(1, j + 1, floors),
      point(-1, j + 1, floors),
      silver,
    )
}

export function landmarkBases(marina: number[][], ground?: Ground) {
  const podium = new District(),
    wing = new District(),
    shadeRing = new District(),
    marinaBase = new District(),
    hotel = new District()
  gallery(podium, 28.3, 24.4, 6.6, 5.4)
  podium.place(1221, 1082, 0, -0.244, 1, 1, 1)
  gallery(wing, 8.3, 20.65, 17, 2.36)
  wing.place(1182, 1100, 0, -0.244, 1, 1, 1)
  arcade(shadeRing)
  shadeRing.place(1221, 1082, 0, 0, 1, 1, 1)
  gallery(marinaBase, 29.5, 31, 11.65, 4.7, true)
  for (const [x, z] of marina) marinaBase.place(x, z, 0, -0.131, 1, 1, 1)
  gallery(hotel, 50.88, 14.97, 8, 3.2, true)
  sail(hotel)
  hotel.place(-2530 - 51 * 0.78, 2950, 0, 0.26, 1, 1, 1)
  return [podium, wing, shadeRing, marinaBase, hotel].map((g, i) => {
    if (ground) for (const m of g.placements) g.footprints.place(ground, m)
    return g.batch('Litoral / Galeria ' + i)
  })
}
