import * as T from 'three'
import { circle, seed, vec, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { Masonry } from './masonry'

const { sin, cos, PI } = Math

/** One bay of the clerestory: a tall pale gable with an oval light, leaning inwards. */
function gable() {
  const c = new Masonry(),
    glass = new Masonry()
  const height = 16.4,
    half = 3.42,
    thick = 0.95
  // Local z is the outward normal. The face leans back as it rises.
  const at = (u: number, v: number, d: number): XYZ => [u, v, d - v * 0.075]
  const edge = (v: number) => half * (1 - v / height) + 0.34
  const outline = [
    new T.Vector2(-edge(0), 0),
    new T.Vector2(edge(0), 0),
    new T.Vector2(edge(height), height),
    new T.Vector2(-edge(height), height),
  ]
  const oval = (u: number, v: number, a: number, b: number, n = 22) =>
    Array.from({ length: n }, (_, i) => new T.Vector2(u + a * cos((i * circle) / n), v + b * sin((i * circle) / n)))
  const holes = [oval(0, 5.1, 0.98, 1.72), oval(-1.72, 2.05, 0.52, 0.86, 14), oval(1.72, 2.05, 0.52, 0.86, 14), oval(0, 9.2, 0.34, 1.25, 14)]
  const flat = [...outline, ...holes.flat()]
  const faces = T.ShapeUtils.triangulateShape(outline, holes)
  for (const d of [thick / 2, -thick / 2]) {
    const o = c.xyz.length / 3
    for (const p of flat) c.vertex(at(p.x, p.y, d), p.x, p.y, d > 0 ? 1 : 0.86)
    for (const [i, j, k] of faces) c.triangle(o + i, o + j, o + k)
  }
  const wall = (ring: T.Vector2[], shade: number) =>
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]
      c.quad(at(p.x, p.y, thick / 2), at(q.x, q.y, thick / 2), at(q.x, q.y, -thick / 2), at(p.x, p.y, -thick / 2), shade)
    })
  wall(outline, 0.95)
  for (const hole of holes) {
    wall(hole, 0.62)
    const middle = hole.reduce((s, p) => s.add(p), new T.Vector2()).multiplyScalar(1 / hole.length)
    const o = glass.vertex(at(middle.x, middle.y, -0.12), 0, 0)
    for (const p of hole) glass.vertex(at(p.x, p.y, -0.12), 0, 0)
    hole.forEach((_, i) => glass.triangle(o, o + 1 + i, o + 1 + ((i + 1) % hole.length)))
    // Raised collar around the light.
    hole.forEach((p, i) => {
      const q = hole[(i + 1) % hole.length]
      const grow = (w: T.Vector2) => w.clone().sub(middle).multiplyScalar(1.13).add(middle)
      const a = grow(p),
        b = grow(q)
      c.bar(at(a.x, a.y, thick / 2 + 0.03), at(b.x, b.y, thick / 2 + 0.03), 0.17, 0.2, vec(0, 0, 1), 1.03)
    })
  }
  // Rolled coping along both slopes.
  for (const s of [-1, 1])
    c.bar(at(s * edge(0), 0, 0.04), at(s * edge(height), height, 0.04), 0.36, thick + 0.3, vec(1, 0, 0), 1.06, 0.8)
  return { wall: c.geometry('Obergaden / Giebel', 30), glass: glass.geometry('Obergaden / Licht') }
}

export function nave(f: Fabric, m: Palette) {
  const { wall, glass } = gable()
  const rand = seed(733)
  const fruit = [0xb3392c, 0xd9862b, 0x7d9a37, 0x6d2f55, 0xe4c65a].map(
    (color) => new T.MeshStandardMaterial({ color, roughness: 0.24, metalness: 0.05 }),
  )
  const roof = new Masonry()
  roof.tint = [1.12, 1.08, 1.02]
  for (let k = 0; k < 6; k++) {
    const z = -3.75 - 7.5 * k
    for (const s of [-1, 1]) {
      f.add(m.palestone, wall, [s * 8.35, 40.6, z], [1, 1, 1], (s * PI) / 2)
      f.add(m.pane, glass, [s * 8.35, 40.6, z], [1, 1, 1], (s * PI) / 2)
      // A cluster of glazed fruit crowns every gable.
      const x = s * (8.35 - 16.4 * 0.075),
        y = 57.1,
        hue = fruit[(k + (s > 0 ? 2 : 0)) % fruit.length]
      f.line(m.palestone, [x, y - 0.4, z], [x, y + 0.35, z], 0.42)
      for (let i = 0; i < 17; i++) {
        const v = i / 16,
          a = i * 2.4,
          r = 0.52 * Math.sqrt(1 - (v * 1.7 - 0.7) ** 2 * 0.95)
        const size = 0.29 + 0.07 * rand()
        f.jewel(hue, [x + r * sin(a), y + 0.45 + 1.15 * v, z + r * cos(a)], [size, size * 1.08, size])
      }
    }
    // Pyramids of stone tiles over the vault, one for each bay.
    const top: XYZ = [0, 57.5, z]
    const ring: XYZ[] = [
      [-7.5, 46, z + 3.75],
      [7.5, 46, z + 3.75],
      [7.5, 46, z - 3.75],
      [-7.5, 46, z - 3.75],
    ]
    const courses = 9
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4]
      const mix = (a: XYZ, t: number, lift: number): XYZ => [
        a[0] + (top[0] - a[0]) * t,
        a[1] + (top[1] - a[1]) * t + lift,
        a[2] + (top[2] - a[2]) * t,
      ]
      for (let j = 0; j < courses; j++) {
        const t = j / courses,
          u = (j + 1) / courses
        roof.quad(mix(p, t, 0.12), mix(q, t, 0.12), mix(q, u, 0), mix(p, u, 0), 0.93 + 0.14 * rand())
        roof.quad(mix(p, t, 0), mix(q, t, 0), mix(q, t, 0.12), mix(p, t, 0.12), 0.55)
      }
    })
    f.line(m.palestone, [0, 57.2, z], [0, 58.4, z], 0.5)
    f.jewel(m.enamelWhite, [0, 58.8, z], [0.55, 0.62, 0.55])
  }
  f.add(m.quarry, roof.geometry('Langhaus / Dach', 14), [0, 0, 0])
}

/** Roof and crown of the apse: folded stone gables between slender pinnacles. */
export function chevet(f: Fabric, m: Palette) {
  const roof = new Masonry(),
    pale = new Masonry()
  const rand = seed(88)
  const at = (a: number, r: number, y: number): XYZ => [r * sin(a), y, -75 - r * cos(a)]
  const half = PI / 14
  const outer = 14.95 / cos(half)
  for (let k = -3; k <= 3; k++) {
    const a = (k * PI) / 7
    // Two slopes fold along the middle of each bay and die into the apex.
    const crest = at(a, 14.95, 64.2)
    const apex = at(a, 1.4, 74.6)
    for (const s of [-1, 1]) {
      const eave = at(a + s * half, outer, 56.4),
        high = at(a + s * half, 1.5, 73.2)
      const courses = 14
      const mix = (p: XYZ, q: XYZ, t: number, lift = 0): XYZ => [
        p[0] + (q[0] - p[0]) * t,
        p[1] + (q[1] - p[1]) * t + lift,
        p[2] + (q[2] - p[2]) * t,
      ]
      for (let j = 0; j < courses; j++) {
        const t = j / courses,
          u = (j + 1) / courses
        const face: [XYZ, XYZ, XYZ, XYZ] = [mix(eave, high, t, 0.16), mix(crest, apex, t, 0.16), mix(crest, apex, u), mix(eave, high, u)]
        const shade = 0.9 + 0.16 * rand()
        roof.quad(face[0], face[1], face[2], face[3], shade)
        roof.quad(mix(eave, high, t), mix(crest, apex, t), face[1], face[0], 0.5)
      }
      // Front of the gable, set flush above the upper window.
      pale.quad(at(a, 14.95, 56), at(a + s * half, outer, 56), at(a + s * half, outer, 56.4), crest, 1)
      pale.bar(at(a + s * half, outer + 0.05, 56.3), at(a, 15.02, 64.5), 0.42, 0.62, vec(sin(a), 0, -cos(a)), 1.08)
    }
    pale.bar(crest, apex, 0.3, 0.34, vec(cos(a), 0, sin(a)), 1.05)
    f.jewel(m.enamelWhite, at(a, 15, 65.2), [0.4, 0.62, 0.4])
    f.line(m.palestone, at(a, 15, 64.2), at(a, 15, 65), 0.26)
  }
  // Pinnacles rise between the bays, each topped by a sheaf of leaves.
  for (let k = 0; k <= 7; k++) {
    const a = ((k - 3.5) * PI) / 7
    const height = k % 2 ? 15.5 : 13
    const base = at(a, outer + 0.15, 54.6)
    pale.bar(base, [base[0], base[1] + 5, base[2]], 1.25, 1.25, vec(cos(a), 0, sin(a)), 1)
    pale.bar([base[0], base[1] + 5, base[2]], [base[0], base[1] + height, base[2]], 1.05, 1.05, vec(cos(a), 0, sin(a)), 1.05, 0.12)
    const tip = base[1] + height
    for (let i = 0; i < 9; i++) {
      const b = i * 2.4,
        h = i / 8
      f.jewel(m.enamelWhite, [base[0] + 0.3 * (1 - h) * sin(b), tip - 0.5 + 1.3 * h, base[2] + 0.3 * (1 - h) * cos(b)], [0.17, 0.4, 0.17])
    }
  }
  f.add(m.quarry, roof.geometry('Apsis / Dach', 14), [0, 0, 0])
  f.add(m.palestone, pale.geometry('Apsis / Giebel', 25), [0, 0, 0])
}

/** Stone blocks that carry the evangelists above the crossing piers. */
export function shoulders(f: Fabric, m: Palette) {
  const c = new Masonry()
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = 11.8 * s,
        z = -60 + 10 * t
      c.block(x, 31.6, z, 8.5, 13.2, 10.3)
      c.block(x, 44.8, z, 9.1, 0.5, 10.9, 1.08)
      for (let j = -2; j <= 2; j++) c.block(x + s * 4.35, 31.8, z + j * 2, 0.7, 12.6, 0.6, 1.06)
    }
  f.add(m.quarry, c.geometry('Vierung / Schultern', 20), [0, 0, 0])
}
