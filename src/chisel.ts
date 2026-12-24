import { Masonry } from './masonry'
import type { XYZ } from './fabric'

const { sin, cos, abs, sign, PI, hypot, max, min } = Math
export const add = (a: XYZ, b: XYZ, k = 1): XYZ => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
export const sub = (a: XYZ, b: XYZ): XYZ => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mix = (a: XYZ, b: XYZ, t: number): XYZ => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
]
export const dot = (a: XYZ, b: XYZ) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: XYZ, b: XYZ): XYZ => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const unit = (a: XYZ): XYZ => {
  const l = hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}
/** Level direction. Zero looks at the visitor, positive turns to the visitor's right. */
export const heading = (yaw: number): XYZ => [sin(yaw), 0, cos(yaw)]
/** Three axes: right, up and forward of a body part, as the visitor sees it. */
export type Frame = { x: XYZ; y: XYZ; z: XYZ; o: XYZ }
export function frame(o: XYZ, up: XYZ, forward: XYZ): Frame {
  const y = unit(up),
    x = unit(cross(y, forward))
  return { o, x, y, z: cross(x, y) }
}
export const within = ({ o, x, y, z }: Frame, p: XYZ, k = 1): XYZ =>
  add(add(add(o, x, p[0] * k), y, p[1] * k), z, p[2] * k)

export interface Cut {
  /** Corners of the section. */
  n?: number
  /** 1 is an ellipse, smaller values come closer to a box. */
  square?: number
  /** Depth of the folds along the length, as a share of the radius. */
  fold?: (t: number) => number
  /** Turns the folds around the body from one end to the other. */
  twist?: number
  start?: number
  caps?: boolean
  shade?: number
}

/**
 * Stone cut in planes. Every form is a run of straight-edged sections, and
 * neighbouring forms simply enter each other, so that all edges stay hard.
 */
export class Chisel {
  readonly stone = new Masonry()
  readonly dark = new Masonry()
  private into = this.stone
  private space?: { f: Frame; k: number }
  /** Everything carved inside stands in this frame, enlarged k times. */
  within(f: Frame, k: number, carve: () => void) {
    const before = this.space
    if (before) {
      const { f: g, k: scale } = before
      const turn = (v: XYZ): XYZ => sub(within(g, v), g.o)
      this.space = { f: { o: within(g, f.o, scale), x: turn(f.x), y: turn(f.y), z: turn(f.z) }, k: k * scale }
    } else this.space = { f, k }
    carve()
    this.space = before
    return this
  }
  hollow(carve: () => void) {
    this.into = this.dark
    carve()
    this.into = this.stone
  }
  private point(p: XYZ, shade: number) {
    const q = this.space ? within(this.space.f, p, this.space.k) : p
    return this.into.vertex(q, 0, 0, shade)
  }
  /** Closed rings of equally many points. */
  loft(rings: XYZ[][], shade: number | ((j: number, k: number) => number) = 1, caps = true, closed = true) {
    const tone = typeof shade === 'number' ? () => shade : shade
    const n = rings[0].length
    const id = rings.map((ring, j) => ring.map((p, k) => this.point(p, tone(j, k))))
    for (let j = 0; j + 1 < rings.length; j++)
      for (let k = 0; k < (closed ? n : n - 1); k++) {
        const q = (k + 1) % n
        this.into.triangle(id[j][k], id[j + 1][q], id[j][q])
        this.into.triangle(id[j][k], id[j + 1][k], id[j + 1][q])
      }
    if (caps && closed)
      for (const j of [0, rings.length - 1]) {
        const middle = rings[j].reduce((s, p) => add(s, p, 1 / n), [0, 0, 0] as XYZ)
        const c = this.point(middle, tone(j, 0))
        for (let k = 0; k < n; k++) this.into.triangle(c, id[j][k], id[j][(k + 1) % n])
      }
    return this
  }
  /** An open surface, u across and v along. */
  sheet(nu: number, nv: number, at: (u: number, v: number, i: number, j: number) => XYZ, shade?: (i: number, j: number) => number) {
    const rows = Array.from({ length: nv + 1 }, (_, j) =>
      Array.from({ length: nu + 1 }, (_, i) => at(i / nu, j / nv, i, j)),
    )
    return this.loft(rows, shade ? (j, k) => shade(k, j) : 1, false, false)
  }
  /** A body along a bent line. Sizes are half widths along `side` and across it. */
  limb(path: XYZ[], sizes: [number, number][], side: XYZ, cut: Cut = {}) {
    const { n = 6, square = 0.75, fold, twist = 0, start = PI / n, caps = true, shade = 1 } = cut
    const bend = (v: number) => sign(v) * abs(v) ** square
    const last = path.length - 1
    let length = 0
    const along = path.map((p, i) => (length += i ? hypot(...sub(p, path[i - 1])) : 0))
    const depth = path.map((_, j) => fold?.(along[j] / length) ?? 0)
    const rings = path.map((p, j) => {
      const dir = unit(add(unit(sub(path[min(j + 1, last)], p)), unit(sub(p, path[max(j - 1, 0)]))))
      const x = unit(add(side, dir, -dot(side, dir))),
        z = cross(x, dir)
      return Array.from({ length: n }, (_, k) => {
        const a = start + (2 * PI * k) / n + (twist * along[j]) / length
        const r = k % 2 ? 1 - depth[j] : 1
        return add(add(p, x, sizes[j][0] * r * bend(cos(a))), z, sizes[j][1] * r * bend(sin(a)))
      })
    })
    return this.loft(rings, (j, k) => shade * (k % 2 ? 1 - min(0.55, 2.3 * depth[j]) : 1), caps)
  }
  /** A block with six faces between two points. */
  block(a: XYZ, b: XYZ, w: number, d: number, side: XYZ = [1, 0, 0], taper = 1, shade = 1) {
    return this.limb([a, b], [[w * 0.7071, d * 0.7071], [w * 0.7071 * taper, d * 0.7071 * taper]], side, {
      n: 4,
      square: 1,
      shade,
    })
  }
  /** Parallel folds hanging between two points, like a scarf across the chest. */
  swags(a: XYZ, b: XYZ, sag: [number, number], out: [number, number], forward: XYZ, folds: number, width = 0, ridge = 0.022) {
    const n = 12
    const across = unit(sub(b, a))
    return this.sheet(
      n,
      folds * 2,
      (u, v, _, j) => {
        const hang = sin(PI * u) ** 0.8
        const p = mix(a, b, u)
        const edge = j % 2 ? 1 : -1
        const q = add(p, across, (u - 0.5) * width * v)
        return add(
          [q[0], q[1] - (sag[0] + (sag[1] - sag[0]) * v) * hang - 0.012 * v, q[2]],
          forward,
          (out[0] + (out[1] - out[0]) * v) * hang + edge * ridge * (0.35 + 0.65 * hang),
        )
      },
      (_, j) => (j % 2 ? 1 : 0.55),
    )
  }
}
