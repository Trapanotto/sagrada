import type { BufferGeometry } from 'three'
import type { Palette } from './atelier'
import { add, Chisel, frame, heading, mix } from './chisel'
import { distantGeometry, type Fabric, type XYZ } from './fabric'
import { engrave, wordWidth } from './letters'
import { Masonry } from './masonry'
import { floors, scenes, wallFace } from './passion'
import { piece } from './pieces'
import { quality } from './quality'
import { person } from './subirachs'

const { abs, sin, cos, PI, max, min } = Math

// All measures: x to the visitor's right, y up, z out of the church, metres.
/** Lower edge of the porch roof. */
const eaves = 22.6
const roofLine = (x: number) => 32.6 - 0.76 * abs(x)
const roofDepth = (x: number) => 10.4 - 0.13 * abs(x)
/** Middle of each leg on the ground, for one side. */
const feet: [x: number, z: number][] = [[10.85, 11.4], [17.0, 10.8], [22.0, 9.6]]
type Edge = [x: number, y: number][]
/**
 * The three legs of one side, drawn as they stand in front of the visitor: the
 * edge towards the middle and the edge away from it, both from the ground to the
 * eaves. The inner edges curve, so that two legs always close to a steep arch.
 */
const legs: { inner: Edge; outer: Edge }[] = [
  {
    inner: [[9.65, 0], [8.35, 8], [6.75, 16], [5.3, 22], [3.7, 27], [1.75, 30.6], [0, 31.75], [0, 32.75]],
    outer: [[12.1, 0], [10.35, 8], [8.75, 15], [7.85, 19.6], [7.4, 22.6], [7.25, 24.6], [7.2, 25.9], [7.2, roofLine(7.2) + 0.15]],
  },
  {
    inner: [[15.85, 0], [14.45, 6], [13.0, 12], [11.8, 16.6], [10.9, 19.9], [10.0, 22.6], [9.2, roofLine(9.2) - 1.0], [9.2, roofLine(9.2) + 0.15]],
    outer: [[18.2, 0], [16.55, 6], [15.2, 11.4], [14.5, 14.6], [14.2, 17], [14.1, 19], [14.1, 20.4], [14.1, roofLine(14.1) + 0.15]],
  },
  {
    inner: [[20.85, 0], [19.9, 5], [18.85, 9.6], [17.95, 13.2], [17.3, 15.9], [16.6, 17.8], [15.9, roofLine(15.9) - 1.0], [15.9, roofLine(15.9) + 0.15]],
    outer: [[23.15, 0], [22.35, 5], [21.7, 9], [21.35, 11.6], [21.25, 13.4], [21.2, 14.6], [21.2, 15.4], [21.2, roofLine(21.2) + 0.15]],
  },
]
/** The windows of the church lie behind the new wall. Light must still reach them. */
const roses: [number, number, number][] = [[0, 18.87, 6.4], [-10.91, 19.213, 3], [10.91, 19.213, 3]]
const doorHalf = 3.28,
  doorTop = 8.3

function wall() {
  const solid = new Masonry()
  const xs: number[] = []
  for (let x = -19.6; x < 19.61; x += 0.35) xs.push(x)
  for (const edge of [-doorHalf, doorHalf]) xs[xs.reduce((b, x, i) => (abs(x - edge) < abs(xs[b] - edge) ? i : b), 0)] = edge
  const ys = [0, 2.1, 4.2, 6.3, doorTop, 9.5, 9.75, 11, 12.3, 12.6]
  for (let y = 14; y < 33; y += 1.4) ys.push(y)
  const along = [0]
  for (let i = 1; i < xs.length; i++) along.push(along[i - 1] + Math.hypot(xs[i] - xs[i - 1], wallFace(xs[i], 15) - wallFace(xs[i - 1], 15)))
  const ids = new Map<string, number>()
  const vertex = (i: number, y: number) => {
    const key = i + '/' + y.toFixed(3)
    let v = ids.get(key)
    if (v === undefined) {
      // Rain and dust darken the foot and the depth of the niches.
      const depth = wallFace(xs[i], y)
      const shade = (0.86 + 0.14 * min(1, y / 3)) * (0.86 + 0.05 * min(2.8, depth))
      ids.set(key, (v = solid.vertex([xs[i], y, depth], along[i], y, shade)))
    }
    return v
  }
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const x = (xs[i] + xs[i + 1]) / 2
      if (abs(x) < doorHalf && ys[j] < doorTop - 0.01) continue
      const limit = [xs[i], xs[i + 1]].map((v) => roofLine(v) + 0.05)
      if (ys[j] >= max(...limit)) continue
      const [y0, y1] = limit.map((l) => min(ys[j], l)),
        [y2, y3] = limit.map((l) => min(ys[j + 1], l))
      const y = (ys[j] + min(ys[j + 1], ...limit)) / 2
      const a = vertex(i, y0), b = vertex(i + 1, y1), c = vertex(i + 1, y3), d = vertex(i, y2)
      solid.triangle(a, b, c)
      solid.triangle(a, c, d)
    }
  // Side returns close the wall towards the flanks of the church.
  for (const s of [-1, 1]) {
    const x = s * 19.6, z = wallFace(x, 5)
    solid.quad([x, 0, z], [x, 0, -3.6], [x, 17.9, -3.6], [x, 17.9, z], 0.9)
    // Broken corners give the portal the outline of a vault.
    const cut: XYZ[] = [[s * doorHalf, 6.9, 1.96], [s * doorHalf, doorTop, 1.96], [s * 1.7, doorTop, 1.96]]
    const behind = cut.map(([x, y]): XYZ => [x, y, 0.6])
    solid.triangle(...(cut.map((p) => solid.vertex(p, p[0] + 20, p[1], 0.95)) as [number, number, number]))
    solid.quad(cut[0], cut[2], behind[2], behind[0], 0.7)
    // Reveal of the central door, and its lintel.
    solid.quad([s * doorHalf, 0, 1.95], [s * doorHalf, 0, 0.6], [s * doorHalf, doorTop, 0.6], [s * doorHalf, doorTop, 1.95], 0.84)
  }
  solid.quad([-doorHalf, doorTop, 0.6], [doorHalf, doorTop, 0.6], [doorHalf, doorTop, 1.95], [-doorHalf, doorTop, 1.95], 0.7)
  // The pillar between the two halves of the door.
  solid.block(0, 0, 1.4, 1.04, doorTop, 1.6, 0.95)
  solid.block(0, 6.7, 1.45, 1.3, 1.5, 1.7, 0.98)
  // Frames of the side doors.
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) solid.block(s * 12.05 + e * 1.93, 0, 1.7, 0.5, 6.15, 1.3, 0.96)
    solid.block(s * 12.05, 6.15, 1.7, 4.36, 0.95, 1.3, 0.96)
    solid.block(s * 12.05, 0, 2.05, 4.36, 0.16, 1.3, 0.8)
  }
  // Both parts share points and normals, so that no seam shows between them.
  const whole = solid.geometry('Passion / Wand', 40)
  const at = whole.attributes.position.array
  const [heavy, thin]: number[][] = [[], []]
  const index = whole.index!.array
  for (let t = 0; t < index.length; t += 3) {
    const [x, y, z] = [0, 1, 2].map((k) => (at[3 * index[t] + k] + at[3 * index[t + 1] + k] + at[3 * index[t + 2] + k]) / 3)
    const window = z > 1 && y > doorTop + 0.2 && roses.some(([a, b, r]) => Math.hypot(x - a, y - b) < r)
    ;(window ? thin : heavy).push(index[t], index[t + 1], index[t + 2])
  }
  const sheer = whole.clone().setIndex(thin)
  sheer.name = 'Passion / Wand vor den Rosen'
  return { solid: whole.setIndex(heavy), sheer }
}

const spline = (points: Edge, t: number): [number, number] => {
  const n = points.length - 1,
    i = min(n - 1, Math.floor(t * n)),
    u = t * n - i
  const [a, b, c, e] = [points[max(0, i - 1)], points[i], points[i + 1], points[min(n, i + 2)]]
  return [0, 1].map((k) => b[k] + 0.5 * u * (c[k] - a[k] + u * (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k] + u * (3 * (b[k] - c[k]) + e[k] - a[k])))) as [number, number]
}
/** Slender like a bone below, and above it opens into a sheet of stone up to the eaves. */
function leg(out: Masonry, { inner, outer }: (typeof legs)[number], [, z0]: [number, number], s: number, k: number) {
  const rows = 44, n = 30
  const ids: number[][] = []
  for (let j = 0; j <= rows; j++) {
    const t = j / rows
    const a = spline(inner, t), b = spline(outer, t)
    const m = (a[0] + b[0]) / 2
    const width = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2
    const foot = max(0, 1 - t / 0.2) ** 2
    const deep = 0.72 + 0.42 * foot + 0.1 * t
    // The leg leans back from the pavement to the front of the roof.
    const z = z0 + (roofDepth(m) - 1.06 - z0) * (min(1, t / 0.86) ** 1.15)
    const ring: number[] = []
    let along = 0
    let before: XYZ | undefined
    for (let i = 0; i <= n; i++) {
      const q = -PI / 2 + (i * 2 * PI) / n
      const bend = (v: number, e: number) => Math.sign(v) * abs(v) ** e
      let u = bend(cos(q), 0.62), w = bend(sin(q), 0.7)
      // Three round mouldings follow the inner edge, the outer face stays broad and flat.
      const edge = max(0, -u - 0.1) / 0.9
      const rib = abs(sin(3.4 * PI * (w * 0.5 + 0.5) + 0.4)) ** 0.7
      const swell = 1 + (0.17 * rib - 0.1) * edge * (1 - 0.55 * t)
      // One long ridge turns slowly around the shaft.
      const ridge = 0.075 * max(0, cos(q - 1.05 - 0.9 * t - 0.3 * k)) ** 6
      u *= width > 1.6 ? 1 : swell
      w = w * swell + ridge
      const p: XYZ = [s * (a[0] + (b[0] - a[0]) * (0.5 + 0.5 * u)), a[1] + (b[1] - a[1]) * (0.5 + 0.5 * u), z + w * deep]
      if (before) along += Math.hypot(p[0] - before[0], p[1] - before[1], p[2] - before[2])
      before = p
      ring.push(out.vertex(p, 40 * k + along + 3, max(0.01, p[1] * 1.06 + 0.12 * k), 0.93 + 0.07 * edge * rib))
    }
    ids.push(ring)
  }
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j + 1][i]]
      if (s > 0) out.index.push(a, b, c, a, c, d)
      else out.index.push(a, c, b, a, d, c)
    }
}
function porch() {
  const stone = new Masonry(),
    slab = new Masonry(),
    slate = new Masonry()
  stone.tint = [0.9, 0.88, 0.86]
  slab.tint = [0.86, 0.85, 0.84]
  for (const s of [-1, 1]) {
    for (const [k, shape] of legs.entries()) leg(stone, shape, feet[k], s, k)
    // Between the legs a beam runs along the eaves and closes the openings.
    for (const [a, b] of [[7.0, 9.5], [13.9, 16.2], [21, eaves]]) {
      const P = (x: number, up: number, z: number): XYZ => [s * x, roofLine(x) + up, roofDepth(x) + z]
      const under = 1.12
      stone.quad(P(a, -under, -0.42), P(b, -under, -0.42), P(b, 0.1, -0.36), P(a, 0.1, -0.36), 0.97)
      stone.quad(P(a, -under, -0.42), P(b, -under, -0.42), P(b, -under + 0.3, -1.7), P(a, -under + 0.3, -1.7), 0.8)
      stone.quad(P(a, -under + 0.3, -1.7), P(b, -under + 0.3, -1.7), P(b, 0.1, -1.7), P(a, 0.1, -1.7), 0.8)
    }
  }
  // Below the roof the stone is cut in a few broad facets.
  const n = 5
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const at = (k: number): [number, number, number] => {
        const x = (eaves * k) / n
        return [x, roofLine(x), roofDepth(x) - 0.3]
      }
      const [x0, y0, z0] = at(i), [x1, y1, z1] = at(i + 1)
      const m = (x0 + x1) / 2, front = (y0 + y1) / 2, zm = (z0 + z1) / 2
      const P = (x: number, y: number, z: number): XYZ => [s * x, y, z]
      const rows: [number, number][] = [[0, 0.1], [0.45, 1.05], [1, 0]]
      for (let r = 0; r < 2; r++) {
        const [t, u] = [rows[r][0], rows[r + 1][0]], [g, h] = [rows[r][1], rows[r + 1][1]]
        slab.quad(P(x0, y0, z0 * t), P(m, front + g, zm * t), P(m, front + h, zm * u), P(x0, y0, z0 * u), 0.86)
        slab.quad(P(m, front + g, zm * t), P(x1, y1, z1 * t), P(x1, y1, z1 * u), P(m, front + h, zm * u), 0.94)
      }
    }
  // The eaves are a dark moulding, cut from blocks and bent at the ridge.
  const blocks = 13
  for (const s of [-1, 1])
    for (let i = 0; i < blocks; i++) {
      const [x0, x1] = [(eaves * i) / blocks, (eaves * (i + 1)) / blocks - 0.02]
      const P = (x: number, up: number, out: number): XYZ => [s * x, roofLine(x) + up, roofDepth(x) + out]
      const line: [number, number][] = [[0, -1.6], [0, 0.02], [0.32, 0.3], [0.86, 0.42], [1.02, 0.38], [1.12, 0.1], [1.42, -3.4]]
      const tone = 0.92 + 0.16 * abs(sin(i * 5.1))
      for (let j = 0; j + 1 < line.length; j++) {
        const [u, a] = line[j], [v, b] = line[j + 1]
        slate.quad(P(x0, u, a), P(x1, u, a), P(x1, v, b), P(x0, v, b), tone * [0.6, 0.8, 1, 1.15, 1.2, 1][j])
      }
      if (i === blocks - 1) slate.quad(P(x1, 0, -1.6), P(x1, 0.02, 0), P(x1, 1.02, 0.38), P(x1, 1.42, -3.4), 0.9)
    }
  for (const s of [-1, 1]) {
    const y = roofLine(eaves), z = roofDepth(eaves)
    slab.quad([s * eaves, y, 0], [s * eaves, y, z], [s * eaves, y + 1.0, z], [s * eaves, y + 1.45, 0], 0.9)
  }
  // Without courses the stone takes its grain from the place and does not run along the facets.
  slab.uv.fill(0)
  return {
    pillars: stone.geometry('Passion / Schrägsäulen', 32),
    roof: slab.geometry('Passion / Dach', 20),
    slate: slate.geometry('Passion / Schiefertraufe', 20),
  }
}

/** Eighteen columns shaped like bones below a crown of lettered prisms, and the great cross. */
function gallery() {
  const c = new Chisel(),
    white = new Chisel()
  // Pale grey granite against the warm sandstone of the porch.
  white.stone.tint = [1.34, 1.35, 1.37]
  const count = 9, step = 2.02, z = 7.6
  const low = (x: number) => roofLine(x) + 1.05
  const high = (x: number) => 41.6 - 1.02 * abs(x)
  for (const s of [-1, 1])
    for (let i = 0; i < count; i++) {
      const x = step * (i + 0.5)
      const y0 = low(x) + 0.5, y1 = high(x), h = y1 - y0
      const n = 14, rows = 18
      const r = 0.24 + 0.012 * h
      const rings = Array.from({ length: rows + 1 }, (_, j) => {
        const t = j / rows
        // Both ends spread until they touch, the gaps between become tall ovals.
        const knob = abs(2 * t - 1) ** (t > 0.5 ? 2.5 : 3.4)
        const w = r + (step * 0.51 - r) * knob, d = r * 0.95 + 0.62 * knob
        const y = y0 + h * t
        return Array.from({ length: n }, (_, k): XYZ => {
          const a = ((k + 0.5) * 2 * PI) / n
          // A ridge in front and one behind, the section is a pointed oval.
          const px = s * x + Math.sign(cos(a)) * abs(cos(a)) ** 1.25 * w
          const slope = (j === 0 ? low(px) - low(x) : (high(px) - high(x)) * max(0, 2 * t - 1) ** 3)
          return [px, y + slope, z + sin(a) * d + 0.5 * t]
        })
      })
      white.loft(rings, (j, k) => (0.93 + 0.07 * sin((PI * j) / rows)) * (k % 7 === 3 ? 1.05 : 0.97))
      // Behind them a stepped wall carries the names of patriarchs and prophets.
      const top = y0 + 0.4 + h * 0.62
      const ring = (y: (x: number) => number): XYZ[] =>
        [[-1, -0.6], [1, -0.6], [1, 0.6], [-1, 0.6]].map(([u, v]) => {
          const X = x + (u * step) / 2
          return [s * X, y(X), z - 3 + v]
        })
      // The foot follows the slope of the roof and stays above its underside.
      c.loft([ring((X) => low(X) + 0.2), ring(() => top)], 0.93)
      for (let line = 0; line < 3; line++) {
        const name = ancestors[(i + (s > 0 ? count : 0) + line * 5) % ancestors.length]
        // The two blocks in the middle leave room for the window.
        const middle = i ? x : 1.36, size = min(0.62, (i ? 1.8 : 1.16) / wordWidth(name, 1))
        const y = top - 0.8 - line * 0.86
        if (y > y0 + 0.2) engrave(c.stone, name, s * middle - wordWidth(name, size) / 2, y, size, (u, v, w) => [u, v, z - 2.39 + w], 0.05, 0.62)
      }
    }
  const reach = step * count
  for (const s of [-1, 1]) {
    const rail = (f: (x: number) => number, a: number, b: number, front: number, to: Chisel) =>
      to.loft([0, reach + 0.6].map((x): XYZ[] => [[s * x, f(x) + a, z - 1], [s * x, f(x) + a, z + front], [s * x, f(x) + b, z + front - 0.1], [s * x, f(x) + b, z - 1]]), 0.97)
    rail(low, -0.36, 0.52, 1.0, c)
  }
  // The hexagonal stones look down at the square and touch, each a step above the one before.
  const title = ['*IESUS*NAZARENUS', 'REX*IUDAEORUM***']
  const slots = title[0].length
  const width = (reach + 0.35) / slots
  const R = 0.8
  const prism = (x: number, y: number, r: number, back: number, front: number, shade: number) => {
    const hex = (k: number, out: number, drop: number): XYZ[] => Array.from({ length: 6 }, (_, i) => {
      const a = (i * PI) / 3 + PI / 6
      return [x + cos(a) * r * k, y - drop + sin(a) * r * k, z + out]
    })
    white.loft([hex(1, back, 0), hex(1, front - 0.06, 0.1), hex(0.93, front, 0.1), hex(0.84, front, 0.1), hex(0.8, front - 0.07, 0.1)], (j) => [0.86, 1, 1.05, 1.05, 0.78][j] * shade)
  }
  const face = 1.9
  const flower = (x: number, y: number, r: number) => {
    for (let k = 0; k < 6; k++) {
      const a = (k * PI) / 3
      white.limb([[x + cos(a) * r * 0.1, y + sin(a) * r * 0.1, z + face - 0.05], [x + cos(a) * r * 0.62, y + sin(a) * r * 0.62, z + face + 0.02], [x + cos(a) * r, y + sin(a) * r, z + face - 0.05]], [[0.03, 0.05], [r * 0.24, 0.07], [0.01, 0.02]], [-sin(a), cos(a), 0], { n: 4, shade: 1.08 })
    }
  }
  for (const s of [-1, 1])
    for (let i = 0; i < slots; i++) {
      const x = s * width * (i + 0.92)
      const letter = title[s < 0 ? 0 : 1][s < 0 ? slots - 1 - i : i]
      const y = high(x) + 0.42
      prism(x, y, R, -0.9, face, 0.98 + 0.05 * (i % 2))
      if (letter === '*') flower(x, y - 0.1, 0.52)
      else engrave(white.stone, letter, x - (letter === 'I' ? 0.09 : 0.24), y - 0.52, 0.86, (u, v, w) => [u, v, z + face - 0.07 + w], 0.12, 1.12)
      // Cut crystals close the row towards the towers.
      const w = width * 0.52, top = y + 1.75 + 0.3 * (i % 2)
      white.loft([[[x - w, y - 0.6, z - 1.5], [x + w, y - 0.6, z - 1.5], [x + w, y - 0.6, z + 0.5], [x - w, y - 0.6, z + 0.5]], [[x - w, y + 0.9, z - 1.4], [x + w, y + 0.9, z - 1.4], [x + w * 0.8, y + 1.0, z + 0.3], [x - w * 0.8, y + 1.0, z + 0.3]], [[x - 0.05, top, z - 0.7], [x + 0.05, top, z - 0.7], [x + 0.05, top, z - 0.6], [x - 0.05, top, z - 0.6]]], i % 2 ? 0.94 : 1.02)
    }
  // Behind the crystals a coping of long slabs closes the row towards the towers.
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const at = (k: number): XYZ[] => {
        const x = ((reach + 0.5) * k) / 6, h = high(x)
        return [[s * x, h - 0.45, z - 1.9], [s * x, h - 0.45, z - 0.8], [s * x, h + 2.2, z - 1.0], [s * x, h + 2.25, z - 1.35], [s * x, h + 1.1, z - 2.1]]
      }
      c.loft([at(i + 0.004), at(i + 0.996)], 0.9 + 0.05 * (i % 2))
    }
  // The monogram of Christ at the top, and above it a slender cross with cut ends.
  const y = high(0) + 1.0
  prism(0, y, 1.35, -1.2, face + 0.35, 1.03)
  engrave(white.stone, 'X', -0.32, y - 0.6, 0.95, (u, v, w) => [u * 1.35, v, z + face + 0.28 + w], 0.12, 1.12)
  engrave(white.stone, 'P', -0.03, y - 0.85, 1.55, (u, v, w) => [u * 0.8, v, z + face + 0.28 + w], 0.12, 1.12)
  const root = y + 1.2
  const tip = (a: XYZ, b: XYZ, side: XYZ) =>
    white.limb([a, mix(a, b, 0.06), mix(a, b, 0.93), b], [[0.3, 0.3], [0.42, 0.42], [0.42, 0.42], [0.05, 0.05]], side, { n: 4, square: 1, shade: 1.12 })
  tip([0, root - 0.6, z - 0.2], [0, root + 7.4, z - 0.2], [1, 0, 0])
  for (const s of [-1, 1]) {
    tip([0, root + 4.9, z - 0.2], [s * 2.35, root + 4.9, z - 0.2], [0, 1, 0])
    // Struts brace the shaft like roots.
    white.limb([[s * 1.5, root - 0.9, z - 0.2], [s * 0.7, root + 0.9, z - 0.2], [s * 0.12, root + 2.7, z - 0.2]], [[0.34, 0.3], [0.2, 0.2], [0.1, 0.14]], [1, 0, 0], { n: 6 })
  }
  for (const [x, dz, yaw, tall] of [[-1.75, 0.35, 0.55, 1.6], [1.75, 0.35, -0.55, 1.6], [0, 0.75, 0, 1.45]] as const) {
    if (x) white.block([x, y - 1.6, z + dz], [x, y + 0.72, z + dz], 1.3, 1.1, [1, 0, 0], 0.9)
    person(white, { at: [x, y + (x ? 0.72 : 1.1), z + dz], yaw, dress: 'robe', head: x ? 'veil' : 'long', size: tall, look: [0, 0.3], hands: [[-0.1, 1.2, 0.26], [0.1, 1.2, 0.26]], swags: 3 })
  }
  // A narrow window opens in the middle of the wall of names.
  const foot = low(0) + 0.9, spring = low(0) + 4.3, apex = low(0) + 5.2
  const pane = new Chisel()
  pane.loft([[[-0.5, foot, z - 2.36], [0.5, foot, z - 2.36], [0.5, spring, z - 2.36], [0, apex, z - 2.36], [-0.5, spring, z - 2.36]]], 1)
  for (const s of [-1, 1]) {
    c.block([s * 0.58, foot, z - 2.27], [s * 0.58, spring + 0.04, z - 2.27], 0.17, 0.34, [1, 0, 0], 1, 1.06)
    c.block([s * 0.62, spring - 0.06, z - 2.27], [0, apex + 0.12, z - 2.27], 0.17, 0.34, [0, 0, 1], 1, 1.08)
  }
  c.block([-0.74, foot - 0.08, z - 2.22], [0.74, foot - 0.08, z - 2.22], 0.42, 0.17, [0, 0, 1], 1, 1.1)
  c.block([0, foot, z - 2.32], [0, apex, z - 2.32], 0.055, 0.1, [1, 0, 0], 1, 0.95)
  for (const h of [0.34, 0.68]) c.block([-0.5, foot + (spring - foot) * h, z - 2.32], [0.5, foot + (spring - foot) * h, z - 2.32], 0.1, 0.05, [0, 0, 1], 1, 0.95)
  return { cornice: c.stone.geometry('Passion / Giebel', 24), bones: white.stone.geometry('Passion / Knochensäulen', 34), pane: pane.stone.geometry('Passion / Giebelfenster', 24) }
}
const ancestors = ['ABEL', 'NOE', 'ABRAHAM', 'ISAAC', 'IACOB', 'IOSEPH', 'MOYSES', 'IOSUE', 'SAMUEL', 'DAVID', 'ELIAS', 'ISAIAS', 'IEREMIAS', 'EZECHIEL', 'DANIEL', 'IONAS', 'MICHAEAS', 'MALACHIAS']

// The Gospel of Matthew, chapters 26 and 27, in the Latin of the Vulgate.
const gospel = (
  'ET FACTUM EST CUM CONSUMMASSET IESUS SERMONES HOS OMNES DIXIT DISCIPULIS SUIS SCITIS QUIA POST BIDUUM PASCHA FIET ' +
  'ET FILIUS HOMINIS TRADETUR UT CRUCIFIGATUR TUNC CONGREGATI SUNT PRINCIPES SACERDOTUM ET SENIORES POPULI IN ATRIUM ' +
  'PRINCIPIS SACERDOTUM QUI DICEBATUR CAIPHAS ET CONSILIUM FECERUNT UT IESUM DOLO TENERENT ET OCCIDERENT DICEBANT AUTEM ' +
  'NON IN DIE FESTO NE FORTE TUMULTUS FIERET IN POPULO TUNC VENIT IESUS CUM ILLIS IN VILLAM QUAE DICITUR GETHSEMANI ' +
  'ET DIXIT DISCIPULIS SUIS SEDETE HIC DONEC VADAM ILLUC ET OREM TRISTIS EST ANIMA MEA USQUE AD MORTEM SUSTINETE HIC ' +
  'ET VIGILATE MECUM ET PROGRESSUS PUSILLUM PROCIDIT IN FACIEM SUAM ORANS ET DICENS PATER MI SI POSSIBILE EST TRANSEAT ' +
  'A ME CALIX ISTE VERUMTAMEN NON SICUT EGO VOLO SED SICUT TU '
).trim().split(' ')
const golden = new Set(['IESUS', 'IESUM', 'GETHSEMANI', 'PASCHA', 'CALIX', 'PATER', 'CRUCIFIGATUR'])
type Panel = (x: number, y: number, z: number) => XYZ
function text(plain: Masonry, gold: Masonry, at: Panel, w: number, y0: number, y1: number, from: number, h = 0.082) {
  let i = from
  for (let y = y1 - h - 0.05; y > y0; y -= h * 1.2) {
    const line: string[] = []
    let length = 0
    while (length + wordWidth(gospel[i % gospel.length], h) < w - 0.06) {
      const word = gospel[i++ % gospel.length]
      line.push(word)
      length += wordWidth(word, h) + h * 0.12
    }
    const space = line.length > 1 ? (w - 0.06 - line.reduce((s, t) => s + wordWidth(t, h), 0)) / (line.length - 1) : 0
    let x = -w / 2 + 0.03
    for (const word of line) {
      const g = golden.has(word)
      x = engrave(g ? gold : plain, word, x, y, h, at, g ? 0.04 : 0.026 + 0.016 * abs(sin(i * 3.7)), g ? 1.25 : 1.05 + 0.4 * abs(sin(i * 1.7 + y * 5)))
      x += space
    }
  }
}
/** Bronze leaves covered with the text of the Passion, and two pictured doors. */
function doors() {
  const bronze = new Masonry(), gold = new Masonry()
  const relief = new Chisel()
  const letters = new Masonry(), pane = new Masonry()
  const patina: [number, number, number] = [0.52, 0.6, 0.6]
  bronze.tint = patina
  letters.tint = [1.15, 1.2, 1.16]
  relief.stone.tint = [0.9, 1.06, 0.98]
  const slab = (at: Panel, w: number, y0: number, y1: number, thick = 0.12) => {
    const [a, b] = [-w / 2, w / 2]
    bronze.quad(at(a, y0, 0), at(b, y0, 0), at(b, y1, 0), at(a, y1, 0), 0.6)
    bronze.quad(at(b, y0, -thick), at(a, y0, -thick), at(a, y1, -thick), at(b, y1, -thick), 0.6)
    for (const x of [a, b]) bronze.quad(at(x, y0, 0), at(x, y0, -thick), at(x, y1, -thick), at(x, y1, 0), 0.8)
    for (const y of [y0, y1]) bronze.quad(at(a, y, 0), at(b, y, 0), at(b, y, -thick), at(a, y, -thick), 0.8)
  }
  for (const s of [-1, 1]) {
    // Outer leaf stays shut, the inner one stands open into the church.
    const w = 1.12
    const shut: Panel = (x, y, z) => [s * (doorHalf - w / 2) + x, y, 1.12 + z]
    slab(shut, w, 0.05, 5.5)
    text(letters, gold, shut, w, 0.12, 5.47, s < 0 ? 0 : 55)
    const a = -s * 1.36
    const hinge: XYZ = [s * (doorHalf - w - 0.02), 0, 1.06]
    const open: Panel = (x, y, z) => {
      const t = w / 2 - s * x
      return [hinge[0] - s * t * cos(a) - s * z * sin(abs(a)) * 1, y, hinge[2] - t * abs(sin(a)) + z * cos(a)]
    }
    slab(open, w, 0.05, 5.5)
    text(letters, gold, open, w, 0.12, 5.47, s < 0 ? 28 : 83)
    // Dark panes fill the portal above the leaves.
    const above: Panel = (x, y, z) => [s * (doorHalf + 0.52) * 0.5 + x, y, 1.06 + z]
    const half = (doorHalf - 0.52) / 2
    pane.quad(above(-half, 5.62, 0), above(half, 5.62, 0), above(half, doorTop, 0), above(-half, doorTop, 0))
    slab(above, half * 2, 5.5, 5.64, 0.2)
    slab((x, y, z) => above(x, y, z + 0.03), 0.07, 5.6, doorTop, 0.1)
    // Side doors: the garden of Gethsemane on the left, the mock coronation on the right.
    const side: Panel = (x, y, z) => [s * 12.05 + x, y, 1.5 + z]
    for (const e of [-1, 1]) slab((x, y, z) => side(e * 0.86 + x, y, z), 1.68, 0.18, 4.75)
    pane.quad(side(-1.7, 4.75, -0.05), side(1.7, 4.75, -0.05), side(1.7, 6.2, -0.05), side(-1.7, 6.2, -0.05))
    slab(side, 3.4, 4.72, 4.84, 0.2)
    text(letters, gold, side, 3.3, 0.24, s < 0 ? 2.1 : 1.12, s < 0 ? 63 : 20, 0.1)
    // Facets of crumpled bronze surround the scene.
    const rock = (x: number, y: number) => 0.05 + 0.13 * abs(sin(x * 2.3 + y * 1.1 + s)) * abs(cos(y * 1.7 - x))
    relief.sheet(9, 13, (u, v) => {
      const x = -1.66 + 3.32 * u, y = (s < 0 ? 2.2 : 1.2) + (s < 0 ? 2.5 : 3.5) * v
      const rim = u === 0 || u === 1 || v === 0 || v === 1
      return side(x, y, rim ? 0.02 : rock(x, y))
    }, (i, j) => 0.75 + 0.3 * abs(sin(i * 2.1 + j * 1.3)))
    if (s < 0) {
      // He prays under the moon while the others sleep.
      person(relief, { at: side(0.5, 2.75, 0.1), yaw: -0.85, dress: 'robe', head: 'long', beard: true, size: 1.05, pelvis: [0, 0.62, 0], neck: [-0.04, 1.16, 0.02], look: [0, 0.45], hands: [[-0.3, 1.22, 0.16], [-0.24, 1.2, 0.2]] })
      for (const [x, y, t] of [[-1.15, 2.24, 0.5], [-0.5, 2.24, -0.3], [1.25, 2.24, -0.5]] as const)
        person(relief, { at: side(x, y, 0.1), yaw: t, dress: 'seated', head: 'hood', size: 0.85, pelvis: [0, 0.26, -0.04], neck: [0.08 * t, 0.74, 0.04], look: [t * 0.5, -0.7, t * 0.4], feet: [[-0.15, 0, 0.2], [0.15, 0, 0.2]], hands: [[-0.1, 0.4, 0.2], [0.1, 0.42, 0.2]] })
      relief.limb([side(-0.95, 4.2, 0.06), side(-0.95, 4.2, 0.2)], [[0.24, 0.24], [0.19, 0.19]], [1, 0, 0], { n: 14, square: 1, shade: 1.5 })
    } else {
      person(relief, { at: side(0.1, 1.35, 0.24), yaw: -0.12, dress: 'nude', head: 'long', beard: true, thorns: true, size: 1.85, look: [-0.2, -0.45], hands: [[-0.1, 1.0, 0.16], [0.06, 1.02, 0.18]] })
      person(relief, { at: side(-1.05, 1.35, 0.14), yaw: 0.7, dress: 'armour', head: 'helmet', size: 1.75, hands: [[-0.1, 1.0, 0.2], [0.36, 1.3, 0.16]] })
      person(relief, { at: side(1.12, 1.35, 0.14), yaw: -0.7, dress: 'armour', head: 'helmet', size: 1.75, hands: [[-0.36, 1.35, 0.16], [0.1, 1.0, 0.2]] })
      for (let k = 0; k < 7; k++) relief.block(side(-1.6 + 0.5 * k, 3.6 + 0.2 * abs(sin(k * 2.2)), 0.05), side(-1.6 + 0.5 * k, 4.6, 0.1), 0.38, 0.22, [1, 0, 0], 0.8, k % 2 ? 0.8 : 1.1)
    }
  }
  const print = letters.geometry('Passion / Türschrift', 25)
  // From afar only every fifth stroke remains, enough to keep the sparkle.
  const far = print.clone()
  const strokes = print.index!.array
  far.setIndex(Array.from(strokes).filter((_, i) => Math.floor(i / 12) % 5 === 0))
  distantGeometry.set(print, far)
  return { print, pane: pane.geometry('Passion / Oberlichter', 20), bronze: bronze.geometry('Passion / Bronzetüren', 25), gold: gold.geometry('Passion / Goldene Worte', 25), relief: relief.stone.geometry('Passion / Türreliefs', 24) }
}
/** Bronze curtain that tore from top to bottom, high in the central niche. */
function veil() {
  const c = new Chisel()
  const folds = 64
  for (const s of [-1, 1])
    c.sheet(folds, 6, (u, v, i) => {
      const x = 0.35 + 3.9 * u
      const top = roofLine(x) + 0.1
      // Sheaves of straw, every stalk of another length.
      const bottom = 27.6 + 0.8 * (1 - u) ** 2 - 2.3 * u + 0.5 * sin(i * 12.9) * abs(sin(i * 4.1))
      return [s * (x + 0.2 * (1 - v) * (1 - u)), bottom + (top - bottom) * v, 1.55 + (i % 2 ? 0.13 : 0) + 0.1 * sin(i * 0.9) + 0.35 * sin(v * PI)]
    }, (i, j) => (i % 2 ? 1.1 : 0.45) * (0.8 + 0.04 * j) * (0.8 + 0.3 * abs(sin(i * 3.1))))
  return c.stone.geometry('Passion / Tempelvorhang', 24)
}

/** Four apostles sit high on the bell towers. */
function apostles() {
  const c = new Chisel()
  for (const [i, [x, y]] of ([[-13.2, 38.5], [-4.4, 48], [4.4, 48], [13.2, 38.5]] as const).entries()) {
    const z = 0.55
    c.loft([[[x - 0.5, y - 2.6, z - 1.2], [x + 0.5, y - 2.6, z - 1.2], [x + 0.4, y - 2.5, z - 0.8], [x - 0.4, y - 2.5, z - 0.8]], [[x - 1.5, y - 0.3, z - 1.6], [x + 1.5, y - 0.3, z - 1.6], [x + 1.2, y - 0.3, z + 1.3], [x - 1.2, y - 0.3, z + 1.3]], [[x - 1.5, y, z - 1.6], [x + 1.5, y, z - 1.6], [x + 1.2, y, z + 1.3], [x - 1.2, y, z + 1.3]]], 0.95)
    c.block([x, y, z - 0.6], [x, y + 1.6, z - 0.6], 1.9, 1.5, [1, 0, 0], 0.95, 0.92)
    person(c, { at: [x, y, z], yaw: 0.12 * (i % 2 ? 1 : -1), size: 3, tone: 1.05, dress: 'seated', head: i % 2 ? 'long' : 'hood', beard: true, pelvis: [0, 0.6, -0.12], neck: [0, 1.15, -0.02], look: [0.1 * (i - 1.5), -0.45], feet: [[-0.16, 0, 0.32], [0.16, 0, 0.3]], hands: [[-0.16, 0.72, 0.34], [0.1, 0.85, 0.3]], swags: 6 })
  }
  return c.stone.geometry('Passion / Apostel', 24)
}

type Scene = keyof typeof scenes
const groups: Record<string, Scene[]> = {
  low: ['supper', 'kiss', 'flagellation'],
  right: ['denial', 'judgement'],
  middle: ['longinus', 'veronica', 'maries'],
  top: ['dice', 'crucifixion', 'burial'],
}
function carve(part: string) {
  const c = new Chisel(), steel = new Chisel()
  for (const name of groups[part]) scenes[name](c, steel)
  const made: Record<string, BufferGeometry> = { stone: c.stone.geometry('Passion / Figuren ' + part, 24) }
  if (c.dark.index.length) made.dark = c.dark.geometry('Passion / Schatten ' + part, 24)
  if (steel.stone.index.length) made.steel = steel.stone.geometry('Passion / Stahlkreuz', 24)
  return made
}
const parts = {
  wall, porch, gallery, doors,
  veil: () => ({ veil: veil(), apostles: apostles() }),
  low: () => carve('low'), right: () => carve('right'), middle: () => carve('middle'), top: () => carve('top'),
} satisfies Record<string, () => Record<string, BufferGeometry>>
export const westParts = Object.keys(parts)
/** One job for the workshop. */
export const westPart = (name: string): Record<string, BufferGeometry> => parts[name as 'wall']()

export function westfront(f: Fabric, m: Palette) {
  const materials: Record<string, Palette['ashen']> = {
    solid: m.travertine, sheer: m.travertine, pillars: m.travertine, roof: m.travertine, slate: m.slate, pane: m.nightGlass,
    cornice: m.travertine, bones: m.travertine, apostles: m.travertine, bronze: m.castBronze, print: m.castBronze, relief: m.castBronze, gold: m.wordGold, veil: m.straw,
    stone: m.travertine, dark: m.shade, steel: m.joist as Palette['ashen'],
  }
  for (const name of westParts)
    for (const [key, g] of Object.entries(piece('passion/' + name, () => westPart(name)) as Record<string, BufferGeometry>)) {
      g.userData.sheer = key === 'sheer'
      // Broken letters look worse than coarse leaves, on phones too.
      if (key === 'print') g.userData.detail = 62 * quality.detail
      f.add(materials[key], g, [-30, 0, -60], [1, 1, 1], -PI / 2)
    }
  const block = (x: number, z: number, w: number, d: number) => f.solid(-30 - z, -60 + x, d, w)
  for (const s of [-1, 1]) {
    for (const [x, z] of feet) block(s * x, z, 2.5, 2.4)
    // Plinths and wall between the doors, and the leaves that stay shut.
    block(s * 7.35, 2.6, 6, 5.7)
    block(s * 17.6, 2.3, 6.9, 5.4)
    block(s * 12.05, 1.2, 4.5, 2.6)
    block(s * 2.72, 1.1, 1.12, 0.3)
    block(s * 2.03, 0.5, 0.12, 1)
  }
  block(20.25, 1.35, 2.2, 4.7)
  block(0, 1.4, 0.94, 1.6)
  block(0, 4.7, 2.5, 2.5)
}
void frame
void heading
void floors
