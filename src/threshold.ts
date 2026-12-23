import { piece } from './pieces'
import * as T from 'three'
import type { Palette } from './atelier'
import { Carving } from './carving'
import { flower } from './sculpture'
import { Fabric, circle, seed, vec, closedStone, type XYZ } from './fabric'

const { sin, cos, PI, abs } = Math
const stud = new T.IcosahedronGeometry(1, 1)
const ring = new T.TorusGeometry(1, 0.054, 8, 56)
const disk = new T.CircleGeometry(1, 96)
const up = vec(0, 1, 0),
  front = vec(0, 0, 1)
type Placement = (x: number, y: number, d: number) => XYZ

// Ivy pressed into a bronze door. The local normal points into the opening.
// Use independent moulds with a dark bed, rolled edges and burnished veins.
export function casting(side: number) {
  const c = new Carving(),
    rng = seed(7313 + side * 13)
  for (let i = -3; i <= 3; i++) {
    const vine = (v: number): XYZ => [
      i * 0.368 + 0.092 * sin(v * 14 + i * 4.3 + side * 2.2) + 0.061 * cos(26 * v),
      -0.69 + v * 5.573,
      0.082 + 0.033 * cos(27 * v + i),
    ]
    c.vein(
      Array.from({ length: 32 }, (_, k) => vine(k / 31)),
      0.052,
      0.819,
      0.214,
      9,
      0.069,
    )
    for (let j = 0; j < 34; j++) {
      const t = (j + rng() * 0.66) / 34
      const [x, y, z] = vine(t)
      const s = (j + i) % 2 ? 1 : -1
      const angle = s * (0.49 + rng() * 1.593)
      const r = 0.169 + rng() * 0.189
      const curl = rng() * 0.037,
        inclination = rng() * 0.056
      const leaf = (u: number, v: number): XYZ => {
        const a = 2 * u - 1
        const w =
          a *
          r *
          0.588 *
          sin(PI * v) ** 0.72 *
          (1.0 + 0.16 * cos(14 * v - 1.9) + 0.089 * sin(30 * v) + 0.051 * cos(73 * v))
        const d = v * r + 0.027 * sin(v * PI) * a - 0.09 * r * sin(PI * v * 2.7) * abs(a) ** 2
        return [
          x + w * cos(angle) + d * sin(angle),
          y + d * cos(angle) - w * sin(angle),
          z +
            inclination * v +
            0.077 * sin(v * PI * 0.94) -
            0.192 * abs(w) +
            curl * a * a * sin(v * PI * 1.74) +
            0.007 * cos(v * 29 - abs(a) * 3) * sin(v * PI),
        ]
      }
      c.grid(14, 22, 0.583 + rng() * 0.4, leaf)
      c.vein([leaf(0.5, 0), leaf(0.5, 0.33), leaf(0.5, 0.63), leaf(0.5, 1)], 0.008, 1.66, 0.107, 6)
      for (const edge of [-1, 1])
        for (const step of [0.16, 0.315, 0.477, 0.633]) {
          c.grid(
            4,
            6,
            1.345,
            (u, t) => {
              const v = step + t * 0.26
              const p = leaf(0.5 + edge * t * (0.405 + 0.033 * sin(4 * t)), v)
              const radius = 0.0037 * (1 - t * 0.92)
              return [
                p[0] + radius * cos(circle * u) * sin(angle),
                p[1] + radius * cos(circle * u) * cos(angle),
                p[2] + radius * sin(circle * u),
              ]
            },
            true,
          )
        }
      if ((i + j) % 4 === 1) {
        flower(c, [x, y + 0.058, z + 0.082], 0.068 + 0.072 * rng(), j, 1.48, 5)
      }
    }
  }
  return c.geometry('Efeurelief')
}

function openDoors(f: Fabric, m: Palette) {
  const bronze = new T.MeshStandardMaterial({
    name: 'verdigris',
    map: m.brass.map,
    normalMap: m.brass.normalMap,
    roughnessMap: m.brass.roughnessMap,
    side: T.DoubleSide,
    vertexColors: true,
    color: new T.Color(0.649, 1.381, 1.123),
    roughness: 0.77,
    metalness: 0.38,
    normalScale: new T.Vector2(0.338, 0.338),
  })
  const recess = new T.MeshStandardMaterial({
    color: 0x16312d,
    roughness: 0.731,
    metalness: 0.386,
    normalMap: m.brass.normalMap,
  })
  for (const side of [-1, 1]) {
    const a = side > 0 ? PI - 0.312 : 0.312
    const local: Placement = (u, h, d) => [
      32.084 + u * cos(a) + d * sin(a),
      h,
      -60 + side * 2.556 - u * sin(a) + d * cos(a),
    ]
    // Align the walk boundary with the open panel including its relief.
    for (let i = 0; i < 9; i++) {
      const [x, , z] = local((i - 4) * 0.343, 0, 0.068)
      f.solid(x, z, 0.386, 0.483)
    }
    f.box(recess, local(0, 3.16, 0), [3.103, 6.32, 0.173], a)
    f.add(bronze, piece('door/' + side, () => casting(side)), local(0, 1.078, 0.082), [0.941, 1, 1], a)
    for (const v of [-1, 1]) {
      for (const u of [-1.51, -1.415, 1.415, 1.51]) {
        f.box(m.brass, local(u, 3.16, 0.111 * v), [0.082, 6.32, 0.094], a)
        f.line(m.gold, local(u, 0.07, 0.165 * v), local(u, 6.27, 0.165 * v), 0.012)
      }
      for (const y of [0.107, 0.294, 6.067, 6.246]) {
        f.box(m.brass, local(0, y, 0.103 * v), [3.072, 0.149, 0.067], a)
        for (let k = -8; k <= 8; k++)
          f.add(k % 2 ? m.gold : m.brass, stud, local(k * 0.178, y, 0.147 * v), [0.031, 0.031, 0.021], a)
      }
      for (let i = 0; i < 29; i++) {
        const y = 0.409 + 0.189 * i
        for (const edge of [-1.479, 1.479])
          f.add(m.gold, stud, local(edge, y, v * 0.152), [0.019, 0.028, 0.017], a)
      }
    }
    for (const y of [0.53, 1.09, 2.314, 4.812, 5.703]) {
      f.line(m.brass, local(side * 1.566, y - 0.176, 0), local(side * 1.566, y + 0.176, 0), 0.099)
      for (const k of [-1, 1])
        f.line(m.gold, local(side * 1.566, y + 0.106 * k, 0), local(side * 1.566, y + 0.132 * k, 0), 0.105)
      f.box(m.brass, local(side * 0.87, y, -0.105), [1.342, 0.131, 0.082], a)
    }
    // Worn draw grip on a pair of chased circular escutcheons.
    const u = -side * 1.115
    for (const y of [0.921, 1.751]) {
      for (const r of [0.13, 0.163]) f.add(m.gold, ring, local(u, y, 0.251), [r, r, 0.226], a)
      f.add(m.brass, stud, local(u, y, 0.198), [0.162, 0.162, 0.121], a)
      for (let i = 0; i < 12; i++) {
        const k = (circle * i) / 12
        f.add(m.gold, stud, local(u + cos(k) * 0.115, y + sin(k) * 0.115, 0.277), [0.018, 0.018, 0.012], a)
      }
      f.line(m.gold, local(u, y, 0.198), local(u, y, 0.382), 0.037)
      f.add(m.gold, stud, local(u, y, 0.382), [0.056, 0.063, 0.056], a)
    }
    f.line(m.gold, local(u, 0.921, 0.382), local(u, 1.751, 0.382), 0.041)
    for (let i = 0; i < 17; i++) {
      const y = 1.002 + i * 0.042
      f.line(m.brass, local(u, y, 0.382), local(u, y + 0.013, 0.382), 0.046)
    }
    f.box(m.brass, local(0, 3.104, -0.104), [0.088, 6.123, 0.041], a)
    for (const y of [0.081, 1.28, 2.407, 3.536, 4.659, 5.811]) {
      f.box(m.brass, local(0, y, -0.118), [3.08, 0.081, 0.061], a)
      for (const v of [-1, 1])
        f.add(m.brass, stud, local(v * 0.671, y + 0.211, -0.105), [0.188, 0.183, 0.053], a)
    }
  }
}

// Deeply splayed jambs, a rose in the gallery and glazed lancets draw the
// eye along both axes of the church. Local depth increases towards the nave.
function insidePortal(f: Fabric, m: Palette, face: number) {
  const yaw = face === 0 ? PI : (-face * PI) / 2
  const point: Placement = (u, h, d) => [
    30 * face + u * cos(yaw) + d * sin(yaw),
    h,
    (face ? -60 : 0) - u * sin(yaw) + d * cos(yaw),
  ]
  const turn = new T.Quaternion().setFromAxisAngle(up, yaw)
  const glass = face === 1 ? m.east : m.west
  const spokes = face === 0 ? 16 : 12
  const rose = (x: number, y: number, r: number, d: number, n: number) => {
    const at = (u: number, v: number, z: number) => point(x + r * u, y + r * v, d + z)
    f.add(glass, disk, at(0, 0, 0), [r, r, 1], yaw)
    for (const [radius, depth, w] of [
      [1.103, -0.012, 2.2],
      [1.017, 0.06, 1.34],
      [0.945, 0.091, 0.56],
      [0.887, 0.071, 1.02],
      [0.295, 0.158, 0.829],
      [0.23, 0.118, 0.63],
    ]) {
      f.add(w < 1 ? m.gold : m.ivory, ring, at(0, 0, depth), [radius * r, radius * r, w * r], yaw)
    }
    for (let j = 0; j < n; j++) {
      const a = (circle * j) / n
      const q = turn.clone().multiply(new T.Quaternion().setFromAxisAngle(front, a))
      const spoke = (t: number, s: number, z: number) =>
        at(t * cos(a) - s * sin(a), t * sin(a) + s * cos(a), z)
      f.add(m.bone, ring, spoke(0.588, 0, 0.178), [r * 0.303, r * 0.151, r * 0.457], q)
      f.add(m.gold, ring, spoke(0.588, 0, 0.203), [r * 0.249, r * 0.118, r * 0.226], q)
      f.line(m.gold, spoke(0, 0, 0.146), spoke(0.298, 0, 0.182), r * 0.009)
      f.add(m.iron, ring, spoke(0.787, 0.197, 0.124), [r * 0.112, r * 0.112, r * 0.45], q)
      f.add(m.bone, stud, spoke(1.079, 0, 0.196), [r * 0.096, r * 0.081, r * 0.105], q)
      f.add(m.gold, stud, spoke(1.079, 0, 0.225 + 0.094 * r), [r * 0.027, r * 0.031, r * 0.042], q)
    }
    f.add(m.gold, stud, at(0, 0, 0.147), [0.067 * r, 0.067 * r, 0.058 * r], yaw)
  }
  rose(0, 18.87, 5.94, 0.84, spokes)
  // Stone spandrels complete the arch down to its spring line on both faces.
  for (const sign of [-1, 1]) {
    const slab = new T.Shape()
    slab.moveTo(sign * 3.283, 0)
    slab.lineTo(sign * 3.283, 8.102)
    slab.lineTo(sign * 1.726, 8.102)
    for (let k = 12; k >= 0; k--) {
      const t = k / 12
      slab.lineTo(sign * (3.26 - 1.603 * t * t), t * 8)
    }
    const cut = closedStone(slab, 1.39)
    f.add(m.blocks, cut, point(0, 0, -0.694), [1, 1, 1], yaw)
    f.solid(point(sign * 3.182, 0, 1.21)[0], point(sign * 3.182, 0, 1.21)[2], 0.651, 0.651)
  }
  for (const y of [8.156, 8.44]) f.box(m.brass, point(0, y, 0.77), [3.468, 0.109, 0.16], yaw)
  f.add(m.gold, ring, point(0, 9.645, 1.03), [0.743, 0.743, 1.19], yaw)
  for (let j = 0; j < 12; j++) {
    const a = (circle * j) / 12
    f.add(
      m.gold,
      stud,
      point(0.43 * cos(a), 9.645 + 0.43 * sin(a), 1.12),
      [0.33, 0.113, 0.154],
      turn.clone().multiply(new T.Quaternion().setFromAxisAngle(front, a)),
    )
  }
  f.add(m.lamp, stud, point(0, 9.645, 1.176), [0.196, 0.196, 0.086], yaw)
  if (face === 0) {
    // Enclose the loft in front of the high window.
    for (let j = -5; j <= 5; j++) {
      const u = j * 1.261
      const h = 5.43 - abs(j) * 0.478
      f.line(m.bone, point(u, 26.075, 1.576), point(u, 26.075 + h, 1.576), 0.18)
      f.arch(
        m.ivory,
        point(u - 0.632, 25.836, 1.58),
        point(u + 0.632, 25.836, 1.58),
        point(u, 26.075 + 2 * h, 1.58),
        0.11,
        14,
      )
    }
    for (const y of [25.653, 26.072, 26.436]) f.box(m.ivory, point(0, y, 1.276), [14.93, 0.221, 1.131], yaw)
  }
  // Dark bronze organ-like rails on the overlook. Floor-level openings stay clear.
  f.box(m.blocks, point(0, 11.747, 1.306), [29.54, 0.818, 1.66], yaw)
  for (const y of [11.188, 11.459, 11.982, 12.173, 13.078]) {
    f.line(
      y === 13.078 ? m.gold : m.bone,
      point(-14.79, y, 2.173),
      point(14.79, y, 2.173),
      y === 13.078 ? 0.071 : 0.138,
    )
  }
  for (let j = -34; j <= 34; j++) {
    f.add(m.brass, ring, point(j * 0.412, 12.606, 2.177), [0.204, 0.459, 0.467], yaw)
    f.add(m.gold, stud, point(j * 0.412, 12.606, 2.178), [0.088, 0.123, 0.083], yaw)
  }
  for (const s of [-1, 1]) {
    rose(10.91 * s, 19.213, 2.643, 0.818, 8)
    for (let k = 0; k < 3; k++) {
      const center = s * (7.694 + 2.676 * k)
      f.box(m.iron, point(center, 5.649, 0.798), [2.555, 8.603, 0.131], yaw)
      f.box(glass, point(center, 5.626, 0.912), [2.32, 8.24, 0.057], yaw)
      for (const u of [-1.22, -0.421, 0.421, 1.22]) {
        f.line(
          m.bone,
          point(center + u, 1.432, 1.025),
          point(center + u, 9.729, 1.025),
          abs(u) > 1 ? 0.119 : 0.071,
        )
      }
      for (let j = 0; j <= 15; j++) {
        const y = 1.686 + j * 0.517
        f.line(m.iron, point(center - 1.207, y, 1.014), point(center + 1.207, y, 1.014), 0.026)
      }
      f.box(m.ivory, point(center, 1.3, 1.029), [2.611, 0.389, 0.795], yaw)
      f.arch(
        m.ivory,
        point(center - 1.29, 8.971, 1.131),
        point(center + 1.29, 8.971, 1.131),
        point(center, 12.57, 1.231),
        0.154,
        18,
      )
      rose(center, 9.757, 0.787, 1.151, 7)
    }
    for (const x of [4.24, 5.13, 6.019, 14.41]) {
      const u = s * x
      f.line(m.granite, point(u, 0.083, 1.137), point(u, 11.28, 1.137), 0.345)
      const [x0, , z0] = point(u, 0, 1.137)
      f.solid(x0, z0, 0.864, 0.864)
      for (const y of [0.143, 0.347, 1.1, 10.573, 10.937]) {
        f.line(m.bone, point(u, y - 0.101, 1.137), point(u, y + 0.101, 1.137), 0.427)
      }
      f.line(m.bone, point(u, 12.16, 1.119), point(s * (x < 7 ? 7.086 : 14.301), 24.72, 1.119), 0.229)
      if (x === 4.24)
        f.arch(
          m.bone,
          point(s * 7, 23, 1.019),
          point(s * 14.5, 23, 1.019),
          point(s * 10.5, 31, 1.019),
          0.213,
          18,
        )
    }
    if (s === 1)
      for (const k of [0, 1, 2]) {
        const r = 3.15 + 0.32 * k
        f.arch(
          m.ivory,
          point(-r, 0, 1.06 + k * 0.193),
          point(r, 0, 1.06 + k * 0.193),
          point(0, 17.373 + k * 1.687, 1.06 + k * 0.193),
          0.134,
          32,
        )
      }
    f.box(m.bone, point(s * 10.069, 0.451, 1.002), [8.812, 0.886, 0.682], yaw, true)
  }
}
export function thresholds(f: Fabric, m: Palette) {
  openDoors(f, m)
  for (const face of [-1, 0, 1]) insidePortal(f, m, face)
}
