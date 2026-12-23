import * as T from 'three'
import { numbering } from './numbering'
import type { XYZ } from './fabric'

export type RGB = [number, number, number]
const { abs } = Math

/** Collects masonry faces. Texture coordinates are metres along and up the wall. */
export class Masonry {
  readonly xyz: number[] = []
  readonly uv: number[] = []
  readonly rgb: number[] = []
  readonly index: number[] = []
  tint: RGB = [1, 1, 1]
  vertex(p: XYZ, u: number, v: number, shade = 1) {
    this.xyz.push(...p)
    this.uv.push(u, v)
    this.rgb.push(this.tint[0] * shade, this.tint[1] * shade, this.tint[2] * shade)
    return this.xyz.length / 3 - 1
  }
  triangle(a: number, b: number, c: number) {
    this.index.push(a, b, c)
  }
  /** Four corners in order around the outline. */
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, shade: number | [number, number, number, number] = 1) {
    const s = typeof shade === 'number' ? [shade, shade, shade, shade] : shade
    const width = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const base = along(a)
    const i = this.vertex(a, base, a[1], s[0])
    this.vertex(b, base + width, b[1], s[1])
    this.vertex(c, base + width, c[1], s[2])
    this.vertex(d, base, d[1], s[3])
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  /** A bar with a rectangular section between two points. */
  bar(a: XYZ, b: XYZ, w: number, d: number, side: T.Vector3, shade = 1, taper = 1) {
    const A = new T.Vector3(...a),
      B = new T.Vector3(...b)
    const dir = B.clone().sub(A).normalize()
    const u = side.clone().addScaledVector(dir, -side.dot(dir)).normalize()
    const v = dir.clone().cross(u)
    const corner = (c: T.Vector3, s: number, t: number, k: number) =>
      c
        .clone()
        .addScaledVector(u, (s * w * k) / 2)
        .addScaledVector(v, (t * d * k) / 2)
        .toArray() as XYZ
    const ring: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]
    for (let i = 0; i < 4; i++) {
      const [s, t] = ring[i],
        [p, q] = ring[(i + 1) % 4]
      this.quad(corner(A, s, t, 1), corner(A, p, q, 1), corner(B, p, q, taper), corner(B, s, t, taper), shade)
    }
    for (const [c, k] of [
      [A, 1],
      [B, taper],
    ] as const)
      this.quad(corner(c, -1, -1, k), corner(c, 1, -1, k), corner(c, 1, 1, k), corner(c, -1, 1, k), shade)
  }
  /** `crease` is the angle in degrees above which an edge stays sharp. */
  /** Four coursed walls and a top, with uv in metres. */
  block(x: number, y: number, z: number, w: number, h: number, d: number, shade = 1) {
    const X = w / 2,
      Z = d / 2
    const ring: XYZ[] = [
      [x - X, y, z + Z],
      [x + X, y, z + Z],
      [x + X, y, z - Z],
      [x - X, y, z - Z],
    ]
    const up = (p: XYZ): XYZ => [p[0], p[1] + h, p[2]]
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4]
      this.quad(p, q, up(q), up(p), shade)
    })
    this.quad(up(ring[0]), up(ring[1]), up(ring[2]), up(ring[3]), shade)
  }
  geometry(name: string, crease = 38) {
    const g = new T.BufferGeometry()
    const xyz = new Float32Array(this.xyz)
    const { index } = this
    const faces = new Float32Array(index.length)
    // Average the face normals around each position, but only across soft edges.
    const spot = new Uint32Array(xyz.length / 3)
    const spots = numbering(spot.length),
      columns = numbering(spot.length)
    const mark = (v: number) => Math.round(v * 500) + 1048576
    for (let i = 0; i < spot.length; i++)
      spot[i] = spots.of(columns.of(mark(xyz[3 * i]) + 2097152 * mark(xyz[3 * i + 1])) * 2097152 + mark(xyz[3 * i + 2]))
    const around: number[][] = Array.from({ length: spots.count }, () => [])
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [3 * index[t], 3 * index[t + 1], 3 * index[t + 2]]
      const ux = xyz[b] - xyz[a],
        uy = xyz[b + 1] - xyz[a + 1],
        uz = xyz[b + 2] - xyz[a + 2]
      const vx = xyz[c] - xyz[a],
        vy = xyz[c + 1] - xyz[a + 1],
        vz = xyz[c + 2] - xyz[a + 2]
      faces[t] = uy * vz - uz * vy
      faces[t + 1] = uz * vx - ux * vz
      faces[t + 2] = ux * vy - uy * vx
      for (let j = 0; j < 3; j++) {
        around[spot[index[t + j]]].push(t)
      }
    }
    const limit = Math.cos((crease * Math.PI) / 180)
    const p: number[] = [],
      n: number[] = [],
      uv: number[] = [],
      rgb: number[] = [],
      out: number[] = []
    const known = numbering(spot.length)
    const facing = (v: number) => Math.round(v * 60) + 64
    for (let t = 0; t < index.length; t += 3) {
      const length = Math.hypot(faces[t], faces[t + 1], faces[t + 2])
      if (length < 1e-9) continue
      for (let j = 0; j < 3; j++) {
        const i = index[t + j]
        let x = 0,
          y = 0,
          z = 0
        for (const s of around[spot[i]]) {
          const l = Math.hypot(faces[s], faces[s + 1], faces[s + 2])
          const dot = faces[t] * faces[s] + faces[t + 1] * faces[s + 1] + faces[t + 2] * faces[s + 2]
          if (l < 1e-9 || dot < limit * l * length) continue
          x += faces[s]
          y += faces[s + 1]
          z += faces[s + 2]
        }
        const l = Math.hypot(x, y, z) || 1
        const v = known.of(facing(x / l) + 128 * (facing(y / l) + 128 * (facing(z / l) + 128 * i)))
        if (v === p.length / 3) {
          p.push(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2])
          n.push(x / l, y / l, z / l)
          uv.push(this.uv[2 * i], this.uv[2 * i + 1])
          rgb.push(this.rgb[3 * i], this.rgb[3 * i + 1], this.rgb[3 * i + 2])
        }
        out.push(v)
      }
    }
    g.name = name
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    g.setIndex(out)
    return g
  }
}
function along([x, , z]: XYZ) {
  const r = Math.hypot(x, z)
  return abs(r) < 0.01 ? 0 : Math.atan2(x, z) * r
}
