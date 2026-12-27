import * as T from 'three'
import type { Palette } from './atelier'
import { Fabric, circle, distantGeometry, seed, vec, type XYZ } from './fabric'

type Surface = (a: number, t: number) => T.Vector3
type Tint = (a: number, t: number) => number
const { cos, sin, PI, pow, abs, min, floor } = Math
const porcelain = 0xfff3d9,
  brass = 0xffbb36,
  vermilion = 0xd34922,
  jade = 0x168a71,
  cobalt = 0x20759f,
  ochre = 0xe29526,
  plum = 0x873948
const schemes = [
  [jade, vermilion, brass, cobalt],
  [cobalt, ochre, jade, plum],
  [vermilion, jade, ochre, plum],
  [plum, cobalt, ochre, vermilion],
  [ochre, vermilion, cobalt, jade],
  [jade, plum, vermilion, ochre],
  [cobalt, jade, brass, plum],
  [vermilion, cobalt, ochre, jade],
  [ochre, plum, jade, cobalt],
  [jade, ochre, plum, vermilion],
  [plum, jade, cobalt, ochre],
  [cobalt, vermilion, jade, ochre],
]

// Continuous grout bed + individually raised, flat-glazed tesserae.
// The distance mesh shares vertices and presents the same pigment pattern
// without the tiny gaps that would sparkle at subpixel size.
class Mosaic {
  private points: number[] = []
  private colours: number[] = []
  private near: number[] = []
  private far: number[] = []
  constructor(private rand: () => number) {}
  private vertex(p: T.Vector3, c: T.Color) {
    this.points.push(p.x, p.y, p.z)
    this.colours.push(c.r, c.g, c.b)
    return this.points.length / 3 - 1
  }
  private chip(p: T.Vector3, q: T.Vector3, r: T.Vector3, hue: number) {
    const n = q.clone().sub(p).cross(r.clone().sub(p)).normalize()
    const ctr = p
      .clone()
      .add(q)
      .add(r)
      .multiplyScalar(1 / 3)
    const c = new T.Color(hue).multiplyScalar(0.783 + this.rand() * 0.394)
    const edge = c.clone().multiplyScalar(0.45)
    const base = c.clone().multiplyScalar(0.79)
    const a = this.vertex(p, base)
    this.vertex(q, base)
    this.vertex(r, base)
    this.near.push(a, a + 1, a + 2)
    this.far.push(a, a + 1, a + 2)
    const foot = [p, q, r].map((v) => v.clone().lerp(ctr, 0.045 + this.rand() * 0.064))
    const glaze = foot.map((v) => v.clone().addScaledVector(n, 0.023 + 0.021 * this.rand()))
    for (const v of glaze) this.vertex(v, c)
    for (const v of glaze) this.vertex(v, edge)
    for (const v of foot) this.vertex(v, edge)
    this.near.push(a + 3, a + 4, a + 5)
    for (let k = 0; k < 3; k++) {
      const u = a + 6 + k,
        v = a + 6 + ((k + 1) % 3)
      this.near.push(u, u + 3, v + 3, u, v + 3, v)
    }
  }
  trencadis(s: Surface, cols: number, rows: number, tint: Tint) {
    const step = circle / cols
    const rings = Array.from({ length: rows + 1 }, (_, j) =>
      Array.from({ length: cols }, (_, k) => {
        const edge = j === 0 || j === rows
        const angle = (k + (edge ? 0 : (j % 2) * 0.38 + 0.46 * (this.rand() - 0.5))) * step
        return s(angle, (j + (edge ? 0 : (this.rand() - 0.5) * 0.47)) / rows)
      }),
    )
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const l = (i + 1) % cols,
          p = rings[j][i],
          q = rings[j][l],
          r = rings[j + 1][l],
          v = rings[j + 1][i]
        const a = tint((i + 0.56) * step, (j + 0.34) / rows)
        const b = tint((i + 0.19) * step, (j + 0.72) / rows)
        if (j % 2) {
          this.chip(p, q, r, a)
          this.chip(p, r, v, b)
        } else {
          this.chip(p, q, v, a)
          this.chip(q, r, v, b)
        }
      }
  }
  surface(s: Surface, n: number, m: number, tint: Tint, fine = false, reduce = false) {
    const start = this.points.length / 3
    for (let j = 0; j <= m; j++)
      for (let k = 0; k < n; k++) {
        const a = (k / n) * circle,
          t = j / m
        const i = this.vertex(s(a, t), new T.Color(tint(a, t)))
        if (j === m) continue
        const z = start + j * n + ((k + 1) % n)
        this.near.push(i, z, z + n, i, z + n, i + n)
        if (!fine && (!reduce || k % 2 === 0)) {
          const u = start + j * n + ((k + (reduce ? 2 : 1)) % n)
          this.far.push(i, u, u + n, i, u + n, i + n)
        }
      }
  }
  globe(center: T.Vector3, r: number, colour: number, fine = false) {
    // One vertex per pole keeps the white pearls smooth even in silhouette.
    const color = new T.Color(colour)
    const south = this.vertex(center.clone().add(vec(0, -r, 0)), color)
    const north = this.vertex(center.clone().add(vec(0, r, 0)), color)
    const n = 12,
      m = 6
    for (let j = 1; j < m; j++)
      for (let k = 0; k < n; k++) {
        const a = (circle * k) / n,
          v = (PI * j) / m
        const i = this.vertex(
          center.clone().add(vec(sin(a) * sin(v), -cos(v), cos(a) * sin(v)).multiplyScalar(r)),
          color,
        )
        for (const step of [1, 2]) {
          if (step === 2 && (fine || k % 2 === 1)) continue
          const index = step === 1 ? this.near : this.far
          const next = i - k + ((k + step) % n)
          if (j === 1) index.push(south, next, i)
          if (j === m - 1) index.push(i, next, north)
          else index.push(i, next, next + n, i, next + n, i + n)
        }
      }
  }
  rod(points: T.Vector3[], segments: number, radius: (t: number) => number, colour: number, fine = false) {
    const arc = new T.CatmullRomCurve3(points)
    const frame = arc.computeFrenetFrames(segments, false)
    const path = arc.getSpacedPoints(segments)
    this.surface(
      (a, t) => {
        const i = Math.round(t * segments),
          r = radius(t)
        return path[i]
          .clone()
          .addScaledVector(frame.normals[i], r * cos(a))
          .addScaledVector(frame.binormals[i], r * sin(a))
      },
      8,
      segments,
      () => colour,
      fine,
      true,
    )
  }
  add(f: Fabric, material: T.Material, position: XYZ, yaw: number, name: string) {
    const geom = new T.BufferGeometry()
    geom.name = name
    geom.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    geom.setAttribute('color', new T.Float32BufferAttribute(this.colours, 3))
    geom.setIndex(this.near)
    geom.computeVertexNormals()
    geom.userData.detail = 16
    const far = new T.BufferGeometry()
    far.name = name
    for (const [key, attribute] of Object.entries(geom.attributes)) far.setAttribute(key, attribute)
    far.setIndex(this.far)
    distantGeometry.set(geom, far)
    f.add(material, geom, position, [1, 1, 1], yaw)
  }
}

/** Length of the spires above the bell shell, measured in photographs of the front. */
export const spire = 22.5
// A pleated stone cone, a coloured shaft with round openings that stands for
// the crosier and the ring, and on top the flower-shaped cross with its pearls.
// All heights below are relative to the end of the bell shell.
export function pinnacle(f: Fabric, m: Palette, x: number, y: number, z: number, H: number, index: number) {
  const nth = index - 6
  const [, accent] = schemes[((nth % schemes.length) + schemes.length) % schemes.length]
  const rng = seed(62918 + index * 121)
  const ceramic = new Mosaic(rng),
    metal = new Mosaic(rng)
  const pos: XYZ = [x, y, z]
  const turn = (x > 0 ? PI / 2 : -PI / 2) + (rng() - 0.5) * 0.5
  const height = H - y
  const cement = 0x8f887c,
    dusk = 0x6b655c,
    red = 0x8e3322,
    gold = 0xc08a1e
  // Cone of six pleats. Its folds lean a little and the letters climb the ridges.
  const foot = 0.15,
    neck = 9.6,
    lean = (nth % 2 ? 1 : -1) * 0.22
  const ridge = (a: number) => pow(0.5 + 0.5 * cos(6 * a), 1.6)
  const cone: Surface = (a, t) => {
    const r = (2.52 - 1.36 * t - 0.3 * sin(PI * t)) * (0.9 + 0.17 * ridge(a))
    const angle = a + lean * t
    return vec(r * sin(angle), foot + (neck - foot) * t, r * cos(angle))
  }
  ceramic.surface(cone, 48, 30, (a, t) => {
    const course = abs((t * 15) % 1) < 0.09
    return ridge(a) < 0.1 || course ? dusk : cement
  })
  for (let k = 0; k < 6; k++) {
    const a = (k * circle) / 6
    // White glass letters, one below the other, as raised tablets.
    for (let j = 0; j < 8; j++) {
      const t = 0.17 + j * 0.092
      const c = cone(a, t),
        r = 0.27 - 0.012 * j
      const out = vec(c.x, 0, c.z).normalize(),
        side = vec(-out.z, 0, out.x)
      const at = (u: number, v: number) => c.clone().addScaledVector(side, u * r).addScaledVector(out, 0.05).add(vec(0, v * r * 1.25, 0))
      const shapes = [
        [at(-0.8, -1), at(-0.8, 1), at(0.8, 1)],
        [at(-0.7, -1), at(0, 1), at(0.7, -1)],
        [at(0.8, 1), at(-0.8, 0.8), at(0.7, -0.4), at(-0.8, -1)],
        [at(-0.8, 0.9), at(-0.8, -0.9), at(0.8, -0.9), at(0.8, 0.9)],
      ]
      ceramic.rod(shapes[(k + j * 3 + nth) % 4], 6, () => 0.062, porcelain)
    }
    ceramic.globe(cone(a, 0).setLength(2.62).setY(0.1), 0.4, porcelain)
    ceramic.globe(cone(a + circle / 12, 0).setLength(2.5).setY(0.05), 0.3, cement, true)
  }
  // The shaft leans on the cone, swells around the openings and tapers again.
  const low = neck - 0.15,
    high = height - 3.3
  const shaft: Surface = (a, t) => {
    const r = 1.13 - 0.42 * t + 0.34 * pow(sin(PI * min(1, t * 1.35)), 3)
    const flat = 1 + 0.09 * cos(4 * a)
    return vec(r * flat * sin(a), low + (high - low) * t, r * flat * cos(a))
  }
  ceramic.trencadis(shaft, 24, 18, (a, t) => {
    const zig = t * 6 + 0.42 * abs((((a / circle) * 8) % 1) - 0.5)
    const band = floor(zig)
    if (zig - band < 0.13) return porcelain
    return [red, porcelain, gold, gold, red, gold][band % 6]
  })
  for (let k = 0; k < 4; k++) {
    const a = (k * PI) / 2,
      c = shaft(a, 0.4)
    const out = vec(c.x, 0, c.z).normalize(),
      side = vec(-out.z, 0, out.x)
    const hoop = Array.from({ length: 13 }, (_, i) =>
      c.clone().addScaledVector(out, 0.03).addScaledVector(side, 0.36 * cos((i * circle) / 12)).add(vec(0, 0.36 * sin((i * circle) / 12), 0)))
    metal.rod(hoop, 16, () => 0.07, gold)
    ceramic.globe(c.clone().addScaledVector(out, -0.19), 0.36, 0x15110e)
    // Knobs climb the edges of the shaft.
    for (let j = 0; j < 9; j++) ceramic.globe(shaft(PI / 4 + (k * PI) / 2, 0.06 + j * 0.105).multiply(vec(1.03, 1, 1.03)), 0.13, j % 2 ? accent : porcelain, true)
  }
  // The flower: a thick round shield with a cross on both faces and pearls all around.
  const pearl = 0.31,
    R = 1.5,
    centre = height - R - 2 * pearl + 0.06
  const shield: Surface = (a, t) => {
    // From the middle of one face over the rim to the middle of the other.
    const v = t * 2 - 1,
      r = R * pow(1 - pow(abs(v), 3.2), 0.5) * (1 + 0.05 * cos(12 * a))
    return vec(r * sin(a), centre + r * cos(a), 0.46 * v * (1 + 0.4 * (1 - abs(v))))
  }
  ceramic.trencadis(shield, 24, 12, (a, t) => {
    const petal = cos(4 * a),
      v = abs(t * 2 - 1)
    if (v > 0.93) return porcelain
    return petal > 0.45 ? gold : petal > 0.2 ? porcelain : red
  })
  const pearls = 13
  for (let k = 0; k < pearls; k++) {
    // The lowest place belongs to the shaft.
    const a = ((k + 0.5) * circle * 0.86) / pearls + circle * 0.07 - PI
    const top = k === (pearls - 1) / 2
    const r = R + pearl * 0.6
    ceramic.globe(vec(r * sin(a), top ? height - pearl : centre + r * cos(a), 0), pearl, k % 2 ? porcelain : 0xd8cdb4)
    if (k % 2 === 0)
      for (const s of [-1, 1]) ceramic.globe(vec(0.86 * R * sin(a), centre + 0.86 * R * cos(a), 0.4 * s), 0.19, porcelain, true)
  }
  metal.globe(vec(0, centre, 0.5), 0.34, brass)
  metal.globe(vec(0, centre, -0.5), 0.34, brass)
  ceramic.add(f, m.ceramic, pos, turn, 'Trencadís ' + index)
  metal.add(f, m.gilt, pos, turn, 'Bàcul ' + index)
}
