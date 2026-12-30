import * as T from 'three'
import { beach, surface, terrain } from './land'
import { Footprints, type Ground } from './ground'
import { seed, circle, type XYZ } from './fabric'

type Plan = [number, number]
type Random = () => number
const { sin, cos, PI, floor, abs, max, min, hypot } = Math
const at = (p: Plan, h: number): XYZ => [p[0], h, p[1]]
const mix = (a: Plan, b: Plan, t: number): Plan => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const dist = (a: Plan, b: Plan) => hypot(a[0] - b[0], a[1] - b[1])

// Earth tones are in sRGB, converted once for the per-vertex colour layer.
const palette = (cols: number[]) => cols.map((c) => new T.Color(c))
const pick = (rng: Random, table: T.Color[]) => table[floor(rng() * table.length)]
const walls = palette([
  0xe2cda9, 0xb99882, 0xccc3b1, 0xcb9a70, 0xdac9b9, 0xe4d4c3, 0xb77150, 0xb98e76, 0xdfc49d, 0xdfded1,
  0xa99889, 0xae9992, 0xc8aa8e, 0xc9c1af, 0xd5c8b1, 0xd59478, 0xe1b986, 0xc9bf9b,
])
const roofs = palette([
  0x9c6657, 0xc49572, 0xb17e62, 0xb6957d, 0x826254, 0xc4aa98, 0xc5b29f, 0xb68668, 0x977969, 0xa79385,
  0xaf7060,
])
const leaves = palette([0x5d673d, 0x7b8248, 0x465834, 0x707641, 0x526342, 0x4b5833])
const glass = palette([0x688087, 0x758d90, 0x778582, 0x5c7883])
const [limestone, trim, tile, slate, grey, shade, light] = palette([
  0xb6ae9e, 0xdccfba, 0xb76847, 0x636b68, 0x847a6f, 0x514944, 0xe4d8c1,
])
const backdrop = new T.MeshStandardMaterial({ name: 'skyline', vertexColors: true })

// Each distant block is one indexed mesh with several placements. Keep
// individual spheres for the engine's view-dependent instance compaction.
export class District {
  pos: number[] = []
  tint: number[] = []
  uv: number[] = []
  idx: number[] = []
  placements: T.Matrix4[] = []
  footprints = new Footprints()
  vertex(p: XYZ, col: T.Color, kind: number, v = 0, factor = 1) {
    this.pos.push(...p)
    this.tint.push(col.r * factor, col.g * factor, col.b * factor)
    this.uv.push(kind, v)
    return this.pos.length / 3 - 1
  }
  face(a: XYZ, b: XYZ, c: XYZ, col: T.Color, kind = 0) {
    const i = this.vertex(a, col, kind)
    this.vertex(b, col, kind)
    this.vertex(c, col, kind)
    this.idx.push(i, i + 1, i + 2)
  }
  quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, col: T.Color, type = 0, foot = 1) {
    // Local distance to roof, independent of scale or site elevation.
    const level = type === 1 || type === 5 ? max(0, a[1] - d[1]) : 0
    const i = this.vertex(a, col, type)
    this.vertex(b, col, type)
    this.vertex(c, col, type, level, foot)
    this.vertex(d, col, type, level, foot)
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  wall(a: Plan, b: Plan, y: number, h: number, col: T.Color, kind = 1, foot = 0.7) {
    this.quad(at(a, h), at(b, h), at(b, y), at(a, y), col, kind, foot)
  }
  building(
    x: number,
    z: number,
    w: number,
    l: number,
    y: number,
    h: number,
    col: T.Color,
    roof: T.Color,
    angle: number,
    kind = 1,
    solid = y < 0,
  ) {
    const pt = (s: number, t: number): Plan => [
      x + w * s * cos(angle) - l * t * sin(angle),
      z + w * s * sin(angle) + l * t * cos(angle),
    ]
    const plan = [pt(-1, -1), pt(1, -1), pt(1, 1), pt(-1, 1)]
    if (solid) {
      if (y < -10 && w > 7 && l > 7 && h > 5 && h < 65 && abs(x) < 60 && abs(z) < 60)
        this.footprints.facade(plan, { height: h, style: 3 })
      else this.footprints.shapes.push(plan)
    }
    this.quad(at(plan[0], h), at(plan[3], h), at(plan[2], h), at(plan[1], h), roof)
    for (let j = 0; j < 4; j++)
      this.wall(plan[j], plan[(j + 1) % 4], y, h, col, kind, kind >= 3 && kind <= 4 ? 0.91 : 0.71)
  }
  place(x: number, z: number, base: number, yaw: number, sx: number, sy: number, sz: number) {
    this.placements.push(
      new T.Matrix4()
        .makeRotationY(yaw)
        .scale(new T.Vector3(sx, sy, sz))
        .setPosition(x, base, z),
    )
  }
  batch(name: string) {
    const g = new T.BufferGeometry()
    g.name = name
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    return districtMesh(g, this.placements)
  }
}

export function districtMesh(g: T.BufferGeometry, placements: T.Matrix4[] = []) {
  g.computeVertexNormals()
  g.computeBoundingSphere()
  const mesh = new T.InstancedMesh(g, backdrop, max(1, placements.length))
  placements.forEach((m, i) => mesh.setMatrixAt(i, m))
  mesh.computeBoundingSphere()
  return mesh
}

// Keep the upper silhouette even at several kilometres. Crown density
// follows the streets instead of forming a uniformly filled green carpet.
function grove(g: District, x: number, z: number, r: number, rng: Random, base = 0, rooted = base === 0) {
  const y = base + r * (1.19 + 0.7 * rng())
  // Street trees used to be floating crowns, visible only from the towers.
  const start = g.uv.length
  if (rooted) {
    g.building(x, z, 0.185, 0.185, base - 5, y, shade, shade, 0, 0, false)
    const a = 0.185
    g.footprints.tree(
      [
        [x - a, z - a],
        [x + a, z - a],
        [x + a, z + a],
        [x - a, z + a],
      ],
      y - base,
      r,
    )
  }
  const c = pick(rng, leaves)
  const top = g.vertex([x + r * (rng() - 0.5), y + r, z + r * (rng() - 0.5)], c, 6, 0, 1.19)
  const root = g.vertex([x, y - r, z], c, 6, 0, 0.267)
  const turn = rng() * circle
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * circle) / 5
    g.vertex([x + r * cos(a), y + 0.41 * r * (rng() - 0.38), z + r * sin(a)], c, 6, 0, 0.53 + 0.46 * rng())
    const j = root + 1 + i,
      k = root + 1 + ((i + 1) % 5)
    g.idx.push(top, k, j, root, j, k)
  }
  if (rooted) for (let i = start + 1; i < g.uv.length; i += 2) g.uv[i] = -768
}

function avenue(g: District, a: Plan, b: Plan, rng: Random) {
  const count = max(2, floor(dist(a, b) / (8 + 5 * rng())))
  for (let k = 0; k < count; k++) {
    const [x, z] = mix(a, b, (k + 0.25 + 0.33 * rng()) / count)
    grove(g, x, z, 3.16 + 2.7 * rng(), rng)
  }
}

interface Parcel {
  a: Plan
  b: Plan
  c: Plan
  d: Plan
  height: number
  floors: number
}

function frontages(
  g: District,
  outer: Plan[],
  origin: Plan,
  depth: number,
  floors: number,
  rng: Random,
  near: boolean,
  old: boolean,
) {
  const lots: Parcel[] = []
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i],
      b = outer[(i + 1) % outer.length]
    const span = dist(a, b)
    const count = max(1, Math.round(span / (near ? 14 + rng() * 8 : 27 + rng() * 11)))
    let start = a
    for (let j = 0; j < count; j++) {
      const end = j + 1 === count ? b : mix(a, b, (j + 0.77 + rng() * 0.46) / count)
      const n = max(2, floors + floor(rng() * 4) - 2 + (count === 1 ? 1 : 0))
      const h = 1.33 + n * (3.1 + 0.32 * rng())
      lots.push({
        a: start,
        b: end,
        c: mix(start, origin, depth),
        d: mix(end, origin, depth),
        height: h,
        floors: n,
      })
      start = end
    }
  }
  g.footprints.facade(outer, {
    style: 2,
    height: min(...lots.map((l) => l.height)),
    lots: lots.map(({ a, b, height, floors }) => ({
      a,
      b,
      height,
      floors,
      bays: max(1, Math.round(dist(a, b) / 3.25)),
    })),
  })
  for (const [i, lot] of lots.entries()) {
    const { a, b, c, d, height: h } = lot
    const prior = lots[(i + lots.length - 1) % lots.length].height
    const wall = pick(rng, walls),
      roof = pick(rng, roofs)
    const kind = rng() < 0.38 ? 5 : 1
    g.wall(a, b, -18, h, wall, kind, 0.62)
    g.wall(d, c, -18, h, pick(rng, walls), kind, 0.37)
    if (abs(h - prior) > 0.04) g.wall(a, c, min(h, prior), max(h, prior), limestone, 0, 0.75)
    const w = dist(a, b)
    // Sun rooms jut beyond the street wall in older neighbourhoods.
    // Use the same eaves datum as the dwelling behind each enclosed gallery.
    const feature = seed(floor(w * 6221 + h * 7447 + prior * 612))
    const projection = feature()
    if (near && projection < (old ? 0.31 : 0.217) && w > 11 && h > 13) {
      const dx = (b[1] - a[1]) / w
      const dz = (a[0] - b[0]) / w
      const pt = (s: number, t: number): Plan => [a[0] - dz * s + dx * t, a[1] + dx * s + dz * t]
      const left = w * (0.133 + feature() * 0.395)
      const width = min(w * 0.319, 6.87)
      const ends = [
        pt(left, -0.052),
        pt(left + 0.548, 1.391),
        pt(left + width - 0.548, 1.391),
        pt(left + width, -0.052),
      ]
      const high = h - (feature() > 0.62 ? 3.26 : 0.0)
      for (let k = 1; k < 4; k++) {
        const prev = ends[k - 1],
          next = ends[k]
        g.wall(prev, next, 4.11, high, trim, k === 2 ? 5 : 0, 0.749)
        g.wall(prev, next, 3.683, 4.11, limestone, 0, 0.326)
      }
      g.quad(at(ends[0], high), at(ends[1], high), at(ends[2], high), at(ends[3], high), light)
    }
    const ridge = old ? 0.358 : 0.087
    if (rng() < ridge) {
      const mid = at(mix(a, c, 0.48), h + 2.85),
        end = at(mix(b, d, 0.48), h + 2.85)
      g.quad(at(a, h), mid, end, at(b, h), tile)
      g.quad(mid, at(c, h), at(d, h), end, roof)
      g.face(at(a, h), at(c, h), mid, wall)
      g.face(at(d, h), at(b, h), end, limestone)
    } else {
      g.quad(at(a, h), at(c, h), at(d, h), at(b, h), roof)
      const roll = rng()
      if (roll < 0.45 + (near ? 0.31 : 0)) {
        // The small service blocks back onto different party walls. Small
        // variations in elevation keep the roofs visibly stepped.
        const south = mix(a, c, 0.45),
          north = mix(b, d, 0.45)
        const p = mix(south, north, 0.291 + 0.412 * rng())
        const yaw = Math.atan2(b[1] - a[1], b[0] - a[0])
        const top = h + 2.14 + 1.63 * rng()
        g.building(
          p[0],
          p[1],
          w * (0.101 + 0.116 * rng()),
          2.2 + 1.18 * rng(),
          h - 0.021,
          top,
          wall,
          rng() < 0.61 ? trim : roof,
          yaw,
          0,
        )
        if (near && feature() < 0.67) {
          const left = mix(a, b, 0.142)
          const right = mix(a, b, 0.833)
          const capL = mix(left, mix(c, d, 0.142), 0.187)
          const capR = mix(right, mix(c, d, 0.833), 0.187)
          const top = h + 1.276
          if (feature() > 0.51) {
            const frontL = mix(left, mix(c, d, 0.142), 0.051)
            const frontR = mix(right, mix(c, d, 0.833), 0.051)
            g.wall(frontL, frontR, h - 0.106, top + 0.794, light, 1, 0.411)
            g.wall(frontL, capL, h - 0.106, top + 0.794, limestone, 0, 0.751)
            g.wall(frontR, capR, h - 0.106, top + 0.794, limestone, 0, 0.751)
            g.wall(capL, capR, h - 0.106, top + 0.794, wall, 0, 0.754)
            g.quad(
              at(frontL, top + 0.794),
              at(capL, top + 0.794),
              at(capR, top + 0.794),
              at(frontR, top + 0.794),
              grey,
            )
          } else {
            g.quad(
              at(left, h + 0.974),
              at(capL, top + 0.722),
              at(capR, top + 0.722),
              at(right, h + 0.974),
              pick(feature, glass),
            )
          }
        }
        if (near && roll < 0.28) {
          const p = mix(mix(a, b, 0.71), mix(c, d, 0.71), 0.832)
          g.building(p[0], p[1], 0.79, 0.66, h - 0.01, h + 2.67, limestone, shade, yaw, 0)
        }
      }
    }
    if (near) {
      // Discontinuous light parapets and brick cornices break the roof line.
      const l = mix(a, c, -0.027),
        r = mix(b, d, -0.027)
      const lip = h + 0.37 + 0.53 * rng()
      g.wall(l, r, h - 0.36, lip, rng() < 0.58 ? trim : limestone, 0, 0.6)
      g.quad(at(l, lip), at(mix(a, c, 0.017), lip), at(mix(b, d, 0.017), lip), at(r, lip), light)
    }
  }
}

function courtyard(id: number, near: boolean, old: boolean) {
  const rng = seed(673 + id * 2753 + (near ? 115 : 0) + (old ? 162 : 0))
  const g = new District()
  const n = old ? 3 + floor(4 * rng()) : 5 + floor(4 * rng())
  const s = 50 + rng() * 3
  const cut = old ? 4.2 + 4 * rng() : 10.9 + 5.2 * rng()
  const q = s - cut
  const outline: Plan[] = [
    [-q, -s],
    [q, -s],
    [s, -q],
    [s, q],
    [q, s],
    [-q, s],
    [-s, q],
    [-s, -q],
  ]
  const cx = rng() * 7 - 3.5,
    cz = rng() * 7 - 3.5
  frontages(g, outline, [cx, cz], 0.31 + rng() * 0.145, n, rng, near, old)
  const h = 2 + rng() * 6
  g.building(cx, cz, 26, 25, -17, h, grey, pick(rng, roofs), 0, 0)
  if (near || rng() < 0.41) {
    g.building(
      cx - 11,
      cz + 5,
      8,
      18,
      h - 0.08,
      h + 3 + rng() * 3,
      limestone,
      pick(rng, roofs),
      0,
      old ? 5 : 0,
    )
    if (near) {
      for (let i = 0; i < 4; i++) grove(g, cx + 7 + 10 * rng(), cz + i * 10 - 17, 4.6 + rng() * 3, rng, h)
      avenue(g, [-55, -42], [-55, 42], rng)
      avenue(g, [-42, 56], [42, 56], rng)
    }
  }
  if (!near) {
    // Separate seeds preserve both the building layout and the traffic
    // corridors. Stop before the chamfers to keep intersections clear.
    const plants = seed(671232 + 7549 * id)
    const side = id % 2 ? 1 : -1
    const kerb = (s + 3.15) * side
    avenue(g, [kerb, -q], [kerb, q], plants)
    avenue(g, [-q, -kerb], [q, -kerb], plants)
  }
  return g
}

function diagonal(id: number) {
  const rng = seed(79191 + 13 * id),
    g = new District()
  for (const s of [-1, 1]) {
    const tri: Plan[] = [
      [52 * s, -31 * s],
      [52 * s, 39 * s],
      [39 * s, 52 * s],
      [-31 * s, 52 * s],
    ]
    frontages(g, tri, [24 * s, 24 * s], 0.495, 5 + floor(rng() * 3), rng, true, false)
    avenue(g, [-33 * s, 42 * s], [42 * s, -33 * s], rng)
    for (let i = 0; i < 7; i++)
      grove(g, s * (17 + 18 * rng()), s * (15 + 19 * rng()), 3.4 + 4.15 * rng(), rng)
  }
  return g
}

function campus(id: number) {
  const g = new District(),
    rng = seed(43691 + 107 * id)
  const style = id % 4
  if (style === 0) {
    // Sawtooth market sheds with glazed clerestories.
    const h = 7 + rng() * 4
    g.building(-11, 8, 31, 35, -21, h, pick(rng, walls), grey, 0, 5)
    for (let k = 0; k < 7; k++) {
      const x = -42 + (k * 62) / 7
      g.quad(
        [x, h, -27],
        [x, h, 43],
        [x + 6.79, h + 3.64, 43],
        [x + 6.79, h + 3.64, -27],
        k % 2 ? slate : limestone,
      )
      g.quad(
        [x + 6.79, h + 3.64, -27],
        [x + 6.79, h + 3.64, 43],
        [x + 62 / 7, h, 43],
        [x + 62 / 7, h, -27],
        glass[0],
      )
      for (const z of [-27, 43]) g.face([x, h, z], [x + 6.79, h + 3.64, z], [x + 62 / 7, h, z], grey)
    }
    g.building(30, 8, 8, 37, -25, h + 3.5, pick(rng, walls), trim, 0, 1)
  } else if (style === 1) {
    const h = 43 + 32 * rng(),
      r = 12 + 6 * rng()
    g.building(0, -9, 41, 27, -19, 8, limestone, grey, 0, 1)
    g.building(-12, -9, r, r * 0.8, 7, h, pick(rng, glass), trim, 0, 4)
    g.building(-12, -9, r * 0.77, r * 0.65, h - 0.04, h + 4, slate, limestone, 0, 0)
    g.building(19, -8, 9, 22, 7, 27, pick(rng, walls), light, 0, 5)
    for (let i = 0; i < 4; i++)
      g.building(-12 + (i - 1.5) * r * 0.572, -9 + r * 0.824, 0.53, 0.8, 8, h + 1.84, trim, trim, 0, 0)
  } else if (style === 2) {
    // Longer apartment bars contrast with the short old-town parcels.
    for (let i = -1; i <= 1; i++) {
      const h = 13 + 23 * rng()
      const x = i * 34
      g.building(x, 0, 9.5, 34, -28, h, pick(rng, walls), trim, 0, 5)
      for (let j = -1; j <= 1; j++)
        g.building(x + 1, j * 23, 5, 3.3, h - 0.088, h + 3.36, limestone, slate, 0, 0)
      avenue(g, [x + 14, -28], [x + 14, 31], rng)
    }
  } else {
    // A park with an offset pavilion.
    g.building(5, -4, 22, 11, -18, 7.48, limestone, tile, 0.235, 5)
    for (let i = 0; i < 40; i++) {
      const a = i * 2.39,
        r = 24 + 25 * rng()
      grove(g, r * cos(a), r * sin(a), 4.27 + 5.4 * rng(), rng)
    }
  }
  avenue(g, [-52, -45], [48, -45], rng)
  avenue(g, [-48, 48], [45, 48], rng)
  return g
}

// Stepped apartment bands on the coastal hills. The ground on the high
// side can sit a full storey above the facade on the low side.
function hillside(id: number) {
  const rng = seed(9561 * id + 3437),
    g = new District()
  for (let i = 0; i < 3; i++) {
    const x = i * 34 - 34
    const z = 18 * rng() - 11
    const h = 7.1 + 13.1 * rng()
    g.building(
      x,
      z,
      8 + 5 * rng(),
      11 + 14 * rng(),
      -61,
      h,
      pick(rng, walls),
      pick(rng, roofs),
      0,
      i === 1 ? 1 : 5,
    )
    if (rng() < 0.57) g.building(x + 1, z - 2, 5, 8, h - 0.1, h + 3.33, trim, slate, 0, 0)
  }
  // Apartment terraces have an open forecourt, with a sparse second
  // stand downhill. The trees belong to the same transformed parcel.
  const plants = seed(3721 + id * 9281)
  avenue(g, [-45, 39], [45, 39], plants)
  for (const u of [-32, -17, 16, 34]) {
    if (plants() > 0.19) grove(g, u + 6 * plants() - 3, -42 + 4 * plants(), 3.2 + plants() * 2.5, plants)
  }
  return g
}

function ridgeHomes(g: District, x: number, z: number, rng: Random) {
  for (let k = -1; k <= 1; k++) {
    const u = x + 32 * k + 8 * rng(),
      v = z + 44 * (rng() - 0.5)
    const y = surface(u, v)
    const slopeX = (surface(u + 9, v) - surface(u - 9, v)) / 18
    const slopeZ = (surface(u, v + 9) - surface(u, v - 9)) / 18
    const steep = hypot(slopeX, slopeZ)
    if (steep > 0.67 || rng() < 0.31) {
      grove(g, u, v, 4.2 + 4.6 * rng(), rng, y, true)
      continue
    }
    // The long axis of a house follows its local contour. Use a darker
    // retaining wall on the downhill side instead of a tall bright gable.
    const yaw = Math.atan2(-slopeX, slopeZ) + 0.2 * (rng() - 0.5)
    const h = y + 5.55 + 7 * rng(),
      w = 7.6 + 4 * rng(),
      d = 5.1 + 3 * rng()
    const col = pick(rng, walls)
      .clone()
      .multiplyScalar(0.478 + 0.216 * rng())
    const roof = pick(rng, roofs)
    g.building(u, v, w + 0.523, d + 0.523, y - 13, y + 1, grey, grey, yaw, 0, true)
    g.building(u, v, w, d, y + 0.61, h, col, roof, yaw, rng() < 0.42 ? 1 : 5)
    if (rng() > 0.49) g.building(u, v, w * 0.42, d * 0.58, h - 0.13, h + 1.99, grey, roof, yaw, 0)
    if (rng() > 0.55) {
      const tx = u - (w + 2) * cos(yaw),
        tz = v - (w + 2) * sin(yaw)
      grove(g, tx, tz, 4.2 + 3.8 * rng(), rng, surface(tx, tz), true)
    }
  }
}

export function* urbanHorizon(ground?: Ground) {
  const rng = seed(98338)
  function* plates(n: number, shape: (i: number) => District) {
    const result: District[] = []
    for (let i = 0; i < n; i++) {
      result.push(shape(i))
      yield
    }
    return result
  }
  const recent = yield* plates(14, (i) => courtyard(i, true, false))
  const aged = yield* plates(9, (i) => courtyard(i, true, true))
  const far = yield* plates(11, (i) => courtyard(i, false, i % 2 === 0))
  const hill = yield* plates(7, hillside)
  const ridges = yield* plates(6, () => new District())
  const hillRng = seed(9340)
  const diverge = yield* plates(4, diagonal)
  const civic = yield* plates(12, campus)
  const choose = (array: District[]) => array[floor(rng() * array.length)]
  const reserved = [
    [1221, 1082],
    [-732, 2480],
    [-591, 2464],
    [2180, 1700],
    [2380, 1930],
    [2692, 2091],
  ]
  for (let i = -49; i <= 49; i++) {
    if (i % 8 === 0) yield
    for (let j = -32; j <= 27; j++) {
      // Same street grid and exclusion test as the nearer 246 Eixample blocks.
      const cx = i * 123 + (j === 0 ? Math.sign(i) * max(0, 49 - 6 * (abs(i) - 1)) : 0)
      const cz = j * 134 - 45
      const radius = hypot(cx, cz + 45)
      if (radius <= 1175) continue
      // Streets start orthogonal, then meander inland. Compress the hill
      // parcels where the warp turns to preserve gaps between neighbouring rows.
      const t = T.MathUtils.smoothstep(radius, 1460, 3260)
      const x = cx + t * (122 * sin(cz * 0.00197 + cx * 0.0005) + 61 * cos(cx * 0.0012))
      const z = cz + t * (83 * sin(cx * 0.0023 + cz * 0.0006) + 114 * sin(cz * 0.0019))
      const height = terrain(x, z)
      if (z > beach(x) - 75 || height > 119 + 93 * rng() || abs(x) > 4750 + rng() * 1300) continue
      if (reserved.some(([a, b]) => hypot(x - a, z - b) < 91)) continue
      const steep = height > 24 || radius > 3610 + rng() * 889
      const old = (x < -831 && z > 783) || z < -1650
      const packed = radius < 2080 + 350 * rng()
      const diag = (i + j === -6 || (i + j === 3 && i <= 2)) && radius < 2190
      const district = steep
        ? choose(hill)
        : diag
          ? choose(diverge)
          : rng() < 0.133
            ? choose(civic)
            : packed
              ? choose(old ? aged : recent)
              : choose(far)
      const turn = diag ? 0 : rng() > 0.5 ? PI / 2 : 0
      const yaw = turn + (rng() > 0.5 ? PI : 0) + t * (0.197 * cos(x * 0.0023) - 0.143 * sin(z * 0.0021))
      const scale = 1 - t * 0.226
      const factor = (old ? 0.911 : 1) * (0.85 + rng() * 0.265)
      const slab = max(0, 1 - radius / 2490)
      const base = max(height + 2.71, -2 + slab * 5)
      const w = scale * (0.974 + 0.048 * rng()),
        d = scale * (1.015 + 0.067 * rng())
      if (height > 24) {
        const segment = min(5, max(0, floor(x / 2000 + 3)))
        ridgeHomes(ridges[segment], x, z, hillRng)
      } else district.place(x, z, base, yaw, turn ? d : w, factor, turn ? w : d)
    }
  }
  yield
  const districts = [...recent, ...aged, ...far, ...hill, ...diverge, ...civic]
  if (ground) {
    for (const district of districts) {
      for (const transform of district.placements) district.footprints.place(ground, transform)
      yield
    }
    for (const strip of ridges) strip.footprints.place(ground)
  }
  return districts
    .filter((g) => g.placements.length)
    .map((g, i) => g.batch('Litoral / Distrito ' + i))
    .concat(ridges.filter((g) => g.idx.length > 0).map((g, i) => g.batch('Litoral / Ladera ' + i)))
}
