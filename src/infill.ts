import * as T from 'three'
import type { XYZ } from './fabric'
import { Masonry } from './masonry'

const { sin, cos, PI, abs } = Math

/** Outline of a pointed light, anticlockwise from its lower left corner. */
function light(x: number, half: number, foot: number, spring: number, tip: number) {
  const n = 6
  const right = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    return new T.Vector2(x + half * (1 - t ** 1.9), spring + (tip - spring) * t)
  })
  return [
    new T.Vector2(x - half, foot),
    new T.Vector2(x + half, foot),
    ...right,
    ...right.slice(0, n).reverse().map((p) => new T.Vector2(2 * x - p.x, p.y)),
  ]
}
const round = (x: number, y: number, a: number, b: number, n: number) =>
  Array.from({ length: n }, (_, i) => new T.Vector2(x + a * cos((2 * PI * i) / n), y + b * sin((2 * PI * i) / n)))

/**
 * The stone between the glass. A bay is a wall with a rose, eight pointed
 * lights and two small eyes cut into it, not a curtain of panes. The two
 * faces are separate: coursed ashlar outside, smooth stone towards the room.
 */
export function infill(w: number, h: number) {
  const s = w / 7.5,
    t = h / 30
  const outline = [
    new T.Vector2(-3.32, 3.7),
    new T.Vector2(3.32, 3.7),
    new T.Vector2(3.32, 27.7),
    new T.Vector2(-3.32, 27.7),
  ]
  const holes = [round(0, 23.85, 2.86, 3.36, 44)]
  for (const x of [-1.9125, -0.6375, 0.6375, 1.9125]) {
    const inner = abs(x) < 1
    holes.push(light(x, 0.46, 4.9, 10.4, 11.8), light(x, 0.46, 13.5, inner ? 17.1 : 16.5, inner ? 18.9 : 18.2))
  }
  for (const x of [-2.6, 2.6]) holes.push(round(x, 19.6, 0.34, 0.4, 14))
  const flat = [outline, ...holes].flat()
  const faces = T.ShapeUtils.triangulateShape(outline, holes)
  const at = (p: T.Vector2, d: number, grow = 0, mid?: T.Vector2): XYZ => {
    const x = mid ? p.x + Math.sign(p.x - mid.x) * grow : p.x
    const y = mid ? p.y + Math.sign(p.y - mid.y) * grow : p.y
    return [x * s, y * t, d]
  }
  return [1, -1].map((side) => {
    const c = new Masonry()
    const deep = 0.3 * side
    const o = c.xyz.length / 3
    for (const p of flat) c.vertex(at(p, deep), p.x + 20, p.y, 1)
    for (const [i, j, k] of faces) c.triangle(o + i, o + j, o + k)
    for (const hole of holes) {
      const mid = hole.reduce((a, p) => a.add(p), new T.Vector2()).multiplyScalar(1 / hole.length)
      const rose = hole.length > 40
      hole.forEach((p, i) => {
        const q = hole[(i + 1) % hole.length]
        c.quad(at(p, deep), at(q, deep), at(q, 0), at(p, 0), 0.82)
        if (rose) return
        // A raised moulding runs around every light.
        const e = deep + 0.07 * side
        c.quad(at(p, e), at(q, e), at(q, deep), at(p, deep), 0.9)
        c.quad(at(p, e), at(q, e), at(q, e, 0.09, mid), at(p, e, 0.09, mid), 1.05)
        c.quad(at(p, e, 0.09, mid), at(q, e, 0.09, mid), at(q, deep, 0.13, mid), at(p, deep, 0.13, mid), 0.94)
      })
    }
    return c.geometry(side > 0 ? 'Fensterwand / außen' : 'Fensterwand / innen', 24)
  })
}
