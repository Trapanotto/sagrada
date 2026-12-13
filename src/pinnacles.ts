import * as T from 'three'
import type { Palette } from './atelier'
import { Fabric, circle, distantGeometry, seed, vec, type XYZ } from './fabric'

type Surface = (a: number, t: number) => T.Vector3
type Tint = (a: number, t: number) => number
const { cos, sin, PI, pow, abs } = Math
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

// Follows the three episcopal attributes of the apostle towers, with an
// independent silhouette, colour order and hand-set glass for each spire.
// All heights below are relative to the end of the bell shell, H - 9 m.
export function pinnacle(f: Fabric, m: Palette, x: number, y: number, z: number, H: number, index: number) {
  const nth = index - 6
  const [field, accent, inlay, shadow] = schemes[nth]
  const rng = seed(62918 + index * 121)
  const ceramic = new Mosaic(rng),
    metal = new Mosaic(rng)
  const pos: XYZ = [x, y, z]
  const turn = (x === 26 ? PI / 2 : x === -26 ? -PI / 2 : 0) + (rng() - 0.5) * 0.49
  const side = nth < 6 ? -1 : 1,
    skew = side * (0.24 + 0.33 * rng())
  const count = [5, 6, 4][nth % 3]
  const size = 0.89 + 0.161 * rng()
  const crest = 0.83 + 0.29 * rng()
  const wave = side * (0.11 + 0.19 * rng())
  const saddle = (a: number) => cos(2 * a)
  const bell: Surface = (a, t) => {
    const r = 1.17 + 0.935 * pow(sin(PI * t), 0.97) + 0.115 * t + 0.094 * sin(8 * a + 2 * t) * sin(PI * t)
    return vec(r * sin(a), -4.12 + 2.969 * t + 0.127 * cos(a * 4) * sin(PI * t), r * cos(a))
  }
  ceramic.trencadis(bell, 28, 7, (a, t) => {
    const scallop = t + 0.113 * cos(count * a)
    if (scallop > 0.737) return accent
    if (scallop < 0.267) return inlay
    return abs(cos(4 * a)) > 0.812 ? porcelain : field
  })
  ceramic.surface(
    (a, t) => vec(sin(a) * (0.86 + 0.31 * t), -4.32 + 0.2 * t, cos(a) * (0.86 + 0.31 * t)),
    28,
    1,
    () => shadow,
  )
  const mitre: Surface = (a, t) => {
    const r = (1.276 + 0.794 * sin(PI * t) - 0.573 * t) * size * (1 + 0.078 * cos(4 * a - 5 * t))
    const angle = a + wave * t
    const top = 6.713 + crest * (1.317 * saddle(a) - 0.22 * cos(a)) + 0.33 * side * sin(a)
    return vec(
      skew * t * t + sin(angle) * r * (1 + 0.244 * sin(PI * t)),
      -1.238 + t * (6.411 + (top - 6.411) * t * t),
      cos(angle) * r * (0.801 + 0.268 * t),
    )
  }
  ceramic.trencadis(mitre, 32, 20, (a, t) => {
    const braid = cos(count * a + sin(PI * t) * side * 1.64)
    const level = t + 0.102 * braid
    if (t > 0.918 || t < 0.048) return porcelain
    if (level < 0.171 || level > 0.839) return inlay
    if (abs(t - 0.5) < 0.039 || abs(sin(a + wave * t)) < 0.098) return porcelain
    if (abs(braid) < 0.23) return brass
    if (abs(braid) > 0.918) return shadow
    return braid < 0 ? accent : field
  })
  // Inward return finishes the two pointed lobes of the mitre. A white
  // glass seam follows the split rim, picked out against the coloured body.
  ceramic.surface(
    (a, t) => mitre(a, 1).lerp(vec(0.172 * sin(a), 3.826, 0.172 * cos(a)), t),
    32,
    3,
    () => shadow,
  )
  for (let i = 0; i < 2; i++) {
    const start = i * PI
    const edge = Array.from({ length: 13 }, (_, k) => mitre(start + (PI * k) / 12, 1))
    ceramic.rod(edge, 16, () => 0.087, porcelain)
    ceramic.globe(edge[0], 0.176, porcelain)
  }
  // Hand-set piping and alternating tassels on the episcopal ring.
  const rim = (anchor: Surface, v: number, w: number, tone: number, body: Mosaic) => {
    body.surface(
      (a, t) => {
        const p = anchor(a, v)
        return p.add(
          vec(sin(a) * cos(circle * t), sin(circle * t), cos(a) * cos(circle * t)).multiplyScalar(w),
        )
      },
      32,
      6,
      () => tone,
      false,
      true,
    )
  }
  rim(bell, 0.516, 0.107, porcelain, ceramic)
  rim(bell, 0.913, 0.142, brass, metal)
  rim(bell, 0.069, 0.089, brass, metal)
  for (let j = 0; j < 12; j++) {
    const a = (j * circle) / 12
    const p = bell(a, 0.49).add(vec(0.095 * sin(a), 0, 0.095 * cos(a)))
    ceramic.globe(p, j % 3 === 0 ? 0.213 : 0.148, j % 3 === 0 ? porcelain : accent, j % 3 !== 0)
    const low = bell(a, 0.113)
    const high = bell(a, 0.414)
    metal.rod([low, bell(a, 0.306), high], 4, () => 0.048, brass, true)
  }
  // A gold crook curves back into a white enamel bud on the outer shoulder.
  const hold = mitre(side * PI * 0.5, 0.292)
  const crook = [
    hold,
    vec(side * 2.085, 1.825, 0.248),
    vec(side * 2.43, 2.786, 0.077),
    vec(side * 2.791, 3.79, 0),
    vec(side * 2.48, 4.177, -0.193),
    vec(side * 2.084, 4.011, -0.24),
    vec(side * 2.025, 3.653, -0.158),
  ]
  metal.rod(crook, 27, (t) => 0.115 + 0.051 * cos(t * 2 * PI), brass)
  ceramic.globe(crook[6], 0.233, porcelain)
  // Thin, coloured ribs accentuate the longitudinal twist of the glaze.
  for (let k = 0; k < count; k++) {
    const a = (circle * k) / count
    const rib = Array.from({ length: 11 }, (_, i) => mitre(a, 0.083 + 0.08 * i))
    ceramic.rod(rib, 12, (t) => 0.055 + 0.037 * sin(t * PI), k % 2 === 0 ? porcelain : inlay, true)
  }
  // Four arms keep the cross legible from oblique and aerial approaches.
  // The pearl is the highest vertex, coincident with the declared peak H.
  const top = H - y,
    hub = top - 1.589
  const pearl = 0.389
  const cross = (t: number) => 0.219 + 0.061 * cos(2 * PI * t) + 0.043 * sin(3 * PI * t)
  ceramic.rod([vec(0, 3.578, 0), vec(0, hub, 0), vec(0, top - pearl, 0)], 12, cross, porcelain)
  const axis = wave + PI / 4
  for (let j = 0; j < 4; j++) {
    const a = axis + j * PI * 0.5
    const arm = (r: number, h: number) => vec(sin(a) * r, hub + h, cos(a) * r)
    const end = arm(1.187, -0.02)
    ceramic.rod([arm(0, 0), arm(0.583, -0.11), end], 7, (t) => cross(t) * 0.78, porcelain)
    ceramic.globe(end, 0.314, j % 2 === 0 ? inlay : accent)
    metal.globe(arm(1.446, -0.02), 0.137, brass)
  }
  metal.globe(vec(0, hub, 0), 0.401, brass)
  ceramic.globe(vec(0, top - pearl, 0), pearl, porcelain)
  ceramic.add(f, m.ceramic, pos, turn, 'Trencadís ' + index)
  metal.add(f, m.gilt, pos, turn, 'Bàcul ' + index)
}
