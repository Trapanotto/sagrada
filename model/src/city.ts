import * as T from 'three'
import { Footprints } from './ground'
import { type Fabric, type XYZ, seed, distantGeometry, circle } from './fabric'

type Plan = [number, number]
const { sqrt, sin, cos, PI } = Math
const length = (a: Plan, b: Plan) => Math.hypot(b[0] - a[0], b[1] - a[1])
const mix = (a: Plan, b: Plan, t: number): Plan => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const at = (p: Plan, h: number): XYZ => [p[0], h, p[1]]
const tones = [
  0xe1ceae, 0xb59c8b, 0xcdab91, 0xddd4c4, 0xbdb5a9, 0xd9b087, 0xb27355, 0xd1c9bd, 0xe5c29a, 0xaf907b,
  0xdbcfc0, 0xc8b194, 0xa39282, 0xdbc2a8, 0xabc0be,
]
const tile = [
  0xa26751, 0xad7865, 0x9f6f64, 0xb88265, 0xb6a89b, 0xa17a6b, 0xad8a74, 0x975e46, 0xb19887, 0xb08b76,
  0xcc9a7c, 0xb99382,
]
const colourCache = new Map<number, T.Color>()
const canvasTones = [0x71947e, 0xb6965a, 0xb1674f, 0x858071]
const trim = 0xe6dac3,
  stone = 0xbbafa2,
  shadow = 0x62575a,
  iron = 0x50494b
// A shared indexed mesh for all lots in a street block. Numbered facade
// charts occupy UV.x bands of 16, with one grid unit per opening and floor.
// Other faces use the same material tags as the walkable neighbourhood.
const footprints = new WeakMap<T.BufferGeometry, Footprints>()
class Block {
  ground = new Footprints()
  xyz: number[] = []
  tint: number[] = []
  normals: number[] = []
  uv: number[] = []
  indices: number[] = []
  simple: number[] = []
  fine = false
  face(points: XYZ[], colour: number, kind = 0, columns = 0, levels = 0, shade = 1, foot = 1) {
    const a = points[0],
      b = points[1],
      c = points[2],
      base = this.xyz.length / 3
    const ax = b[0] - a[0],
      ay = b[1] - a[1],
      az = b[2] - a[2],
      bx = c[0] - a[0],
      by = c[1] - a[1],
      bz = c[2] - a[2]
    const nx = ay * bz - az * by,
      ny = az * bx - ax * bz,
      nz = ax * by - ay * bx,
      inv = 1 / Math.hypot(nx, ny, nz)
    let rgb = colourCache.get(colour)
    if (!rgb) colourCache.set(colour, (rgb = new T.Color(colour)))
    points.forEach((v, i) => {
      const k = shade * (i < 2 ? foot : 1)
      this.xyz.push(...v)
      this.normals.push(nx * inv, ny * inv, nz * inv)
      this.tint.push(rgb.r * k, rgb.g * k, rgb.b * k)
      this.uv.push(kind + (i === 1 || i === 2 ? columns : 0), i > 1 ? levels : 0)
      if (i > 1) {
        this.indices.push(base, base + i - 1, base + i)
        if (!this.fine) this.simple.push(base, base + i - 1, base + i)
      }
    })
  }
  slab(plan: Plan[], y: number, colour: number, kind = 0, shade = 1) {
    this.face(
      plan.map((p) => at(p, y)),
      colour,
      kind,
      0,
      0,
      shade,
    )
  }
  wall(a: Plan, b: Plan, y: number, h: number, colour: number, kind = 0, levels = 0, shade = 1, foot = 1) {
    const bays = levels ? Math.max(1, Math.min(15, Math.round(length(a, b) / 3.23))) : 0
    this.face([at(a, y), at(b, y), at(b, h), at(a, h)], colour, kind, bays, levels, shade, foot)
  }
  prism(plan: Plan[], y: number, h: number, colour: number, cap: number, kind = 0, levels = 0) {
    if (y < 0.5 && h > 0.5) this.ground.shapes.push(plan)
    for (let i = 0; i < plan.length; i++)
      this.wall(plan[i], plan[(i + 1) % plan.length], y, y + h, colour, kind, levels, i % 2 ? 0.79 : 1, 0.71)
    this.slab(plan, y + h, cap, 3)
  }
  mesh(id: string) {
    const g = new T.BufferGeometry()
    footprints.set(g, this.ground)
    g.name = 'Barcelona / ' + id
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.indices)
    if (this.indices.length !== this.simple.length) {
      const low = new T.BufferGeometry()
      for (const [key, attr] of Object.entries(g.attributes)) low.setAttribute(key, attr)
      low.name = g.name
      low.setIndex(this.simple)
      distantGeometry.set(g, low)
      g.userData.detail = 3.72
    }
    return g
  }
}

function rect(x: number, z: number, w: number, d: number): Plan[] {
  return [
    [x - w / 2, z + d / 2],
    [x + w / 2, z + d / 2],
    [x + w / 2, z - d / 2],
    [x - w / 2, z - d / 2],
  ]
}
function octagon(x: number, z: number, r: number, cut: number): Plan[] {
  const u = r - cut
  return [
    [x - u, z + r],
    [x + u, z + r],
    [x + r, z + u],
    [x + r, z - u],
    [x + u, z - r],
    [x - u, z - r],
    [x - r, z - u],
    [x - r, z + u],
  ]
}
function parcelFrame(a: Plan, b: Plan) {
  const len = length(a, b)
  const x = (b[0] - a[0]) / len,
    z = (b[1] - a[1]) / len
  const point = (s: number, t: number): Plan => [a[0] + s * x + z * t, a[1] + s * z - x * t]
  const box = (s: number, t: number, w: number, d: number) => rect(s, -t, w, d).map((q) => point(q[0], -q[1]))
  return { point, box, len }
}
interface Parcel {
  front: Plan
  end: Plan
  rear: Plan
  back: Plan
  height: number
  storeys: number
  style: number
  colour: number
  code: number
}
// Tile the entire ring with trapezoidal parcels. Neighbours share a
// boundary and only the exposed part of each party wall is generated.
function ring(g: Block, outer: Plan[], centre: Plan, ratio: number, rng: () => number, storeys: number) {
  const lots: Parcel[] = []
  // Roof details use an independent sequence, so increasing their
  // fidelity cannot move a wall, alter a park or change the street grid.
  const ornament = seed(Math.floor(1e5 * outer[0][0] + 1e6 * ratio + 17383 * storeys))
  const inner = outer.map((p) => mix(centre, p, ratio))
  for (let i = 0; i < outer.length; i++) {
    const next = (i + 1) % outer.length
    const a = outer[i],
      b = outer[next],
      span = length(a, b)
    const count = Math.max(1, Math.round(span / (13.5 + rng() * 6.76)))
    const offsets = Array.from(
      { length: count + 1 },
      (_, k) => (k + (k === 0 || k === count ? 0 : rng() * 0.43 - 0.215)) / count,
    )
    for (let j = 0; j < count; j++) {
      const l = offsets[j],
        r = offsets[j + 1]
      const floors = Math.max(3, storeys + Math.round(rng() * 3.49 - 1.93) + (count === 1 ? 1 : 0))
      const style = Math.floor(rng() * 3)
      lots.push({
        front: mix(a, b, l),
        end: mix(a, b, r),
        rear: mix(inner[i], inner[next], l),
        back: mix(inner[i], inner[next], r),
        height: 3.821 + (floors - 1) * (3.038 + 0.284 * rng()),
        storeys: floors,
        style,
        colour: tones[Math.floor(rng() * tones.length)],
        code: 16 * (1 + 4 * Math.floor(rng() * 64) + style),
      })
    }
  }
  g.ground.facade(outer, {
    style: 1,
    height: Math.min(...lots.map((l) => l.height)),
    lots: lots.map(({ front: a, end: b, height, storeys: floors }) => ({
      a,
      b,
      height,
      floors,
      bays: Math.max(1, Math.min(15, Math.round(length(a, b) / 3.23))),
    })),
  })
  for (const [i, lot] of lots.entries()) {
    const { front: a, end: b, rear: c, back: d, height: h, colour, storeys: n, style, code } = lot
    const prior = lots[(i + lots.length - 1) % lots.length]
    const { point, box, len: w } = parcelFrame(a, b)
    const roof = tile[Math.floor(rng() * tile.length)]
    const contrast = 0.904 + rng() * 0.16
    g.wall(a, b, -0.18, h, colour, code, n, contrast, 0.46)
    g.wall(d, c, 0.061, h, tones[(i + 2) % tones.length], code + (3 - style) * 16, n, 0.774, 0.31)
    const low = Math.min(h, prior.height) - 0.012
    const high = Math.max(h, prior.height)
    g.face(
      [at(a, low), at(c, low), at(c, high), at(a, high)],
      i % 3 === 0 ? 0xb4957d : stone,
      8192,
      1,
      1,
      0.836,
      0.654,
    )
    const corner = Math.abs(a[0] - b[0]) > 3 && Math.abs(a[1] - b[1]) > 3
    const detail = seed(Math.floor(6941 * w + 5339 * h + 284 * code))
    const profile = ornament()
    // Projecting glazed tribunes and bay windows replace a run of flush
    // openings on selected corner houses. Their canted cheeks catch light.
    if (w > 11 && style !== 1 && detail() < (corner ? 0.534 : 0.214)) {
      const width = Math.min(w * 0.36, 5.26)
      const x = corner ? w * 0.5 : detail() > 0.5 ? w * 0.692 : w * 0.308
      const left = x - width * 0.5,
        right = x + width * 0.5
      const base = 3.923,
        cap = h - (detail() > 0.61 ? h / n : 0.253)
      const sides = [
        point(left, 0.046),
        point(left + 0.658, -1.16),
        point(right - 0.658, -1.16),
        point(right, 0.046),
      ]
      for (let k = 1; k < 4; k++) {
        const u = sides[k - 1],
          v = sides[k]
        g.wall(
          u,
          v,
          base,
          cap,
          k === 2 ? colour : stone,
          k === 2 ? 16 * (2 + 4 * (i + 12)) : 0,
          k === 2 ? Math.round((cap - base) / (h / n)) : 0,
          0.925,
          0.491,
        )
        g.wall(u, v, base - 0.381, base, stone, 0, 0, 1, 0.346)
        g.wall(u, v, cap, cap + 0.318, trim, 0, 0, 1, 0.421)
      }
      g.slab(sides, cap + 0.318, trim)
    }
    const mansard = style !== 1 && profile < 0.146 && w > 9
    if (mansard) {
      // Older red tiled caps, with a shallower slope around the courtyard.
      const L = at(mix(a, c, 0.397), h + 3.52),
        R = at(mix(b, d, 0.397), h + 3.52)
      g.face([at(a, h), at(b, h), R, L], roof, 3)
      g.face([L, R, at(d, h), at(c, h)], 0x98503c, 3)
      g.face([at(c, h), at(a, h), L], stone)
      g.face([at(b, h), at(d, h), R], colour)
      g.face([L, R, [R[0], R[1] + 0.194, R[2]], [L[0], L[1] + 0.194, L[2]]], 0x763d2c)
    } else g.face([at(a, h), at(b, h), at(d, h), at(c, h)], roof, 16384, 1, 1)
    // The coping and a shadow line remain visible even at the skyline.
    const L = point(0, -0.35),
      R = point(w, -0.35)
    g.wall(L, R, h - 0.331, h + 0.427, style === 1 ? stone : trim, 0, 0, 0.963, 0.528)
    g.slab([L, R, point(w, 0.16), point(0, 0.16)], h + 0.427, trim)
    const depth = length(mix(a, b, 0.5), mix(c, d, 0.5))
    const lower = mix(a, c, 0.58),
      upper = mix(b, d, 0.58)
    const { box: penthouse, len: rearWidth } = parcelFrame(lower, upper)
    const mid = rearWidth * (0.36 + 0.28 * rng())
    const cw = rearWidth * (0.32 + 0.23 * rng()),
      ch = 2.314 + 0.967 * rng()
    const hasBooth = rng() > 0.19
    const coping = hasBooth && rng() > 0.5 ? trim : roof
    if (hasBooth && !mansard) {
      const tone = ornament() > 0.55 ? stone : colour
      const half = cw * 0.5
      const pointAt = parcelFrame(lower, upper).point
      const lip = 0.25 - depth * 0.132
      const roofRoom = penthouse(mid, 0.25, cw, depth * 0.263)
      g.prism(roofRoom, h, ch, tone, coping)
      // A darker shadow under each roof overhang survives at telephoto distances.
      const cornice = penthouse(mid, 0.25, cw + 0.343, depth * 0.263 + 0.362)
      g.slab(cornice, h + ch + 0.148, detail() < 0.438 ? trim : coping)
      // Small flues and heat exchangers cluster along the side of the stair core.
      if (detail() < 0.514 && cw > 3.4) {
        const side = detail() < 0.5 ? -1 : 1
        const atShaft = mid + side * (half - 0.579)
        const top = h + ch + 0.149
        const shaftH = 0.61 + detail() * 1.341
        const narrow = shaftH > 1.377
        const width = narrow ? 0.495 : 1.124
        g.prism(penthouse(atShaft, 0.61, width, 0.728), top, shaftH, narrow ? 0xa36d50 : stone, iron)
        g.prism(penthouse(atShaft, 0.61, width + 0.147, 0.878), top + shaftH, 0.163, iron, trim)
        if (!narrow) {
          const x = atShaft + side * (0.5 * width + 0.024)
          g.wall(pointAt(x, 0.329), pointAt(x, 0.893), top + 0.15, top + shaftH - 0.147, shadow, 5)
        }
      }
      for (let face = 0; face < 4; face++)
        g.wall(
          cornice[face],
          cornice[(face + 1) % 4],
          h + ch - 0.138,
          h + ch + 0.148,
          stone,
          0,
          0,
          1.12,
          0.196,
        )
      if (profile > 0.42) {
        g.wall(
          pointAt(mid - half * 0.78, lip - 0.084),
          pointAt(mid + half * 0.78, lip - 0.084),
          h + 0.62,
          h + ch - 0.36,
          0x516165,
          1,
        )
      }
      if (profile > 0.824 && style !== 1) {
        // Rooftop pergola with an inclined strip of canvas.
        const canopy = parcelFrame(point(w * 0.24, 2.21), point(w * 0.69, 2.21))
        const limit = canopy.len
        for (const u of [0, limit])
          for (const offset of [0, 2.6]) {
            const v = canopy.point(u, offset)
            g.wall([v[0] - 0.087, v[1] - 0.099], [v[0] + 0.087, v[1] + 0.099], h, h + 2.35, iron)
          }
        const tone = canvasTones[i % canvasTones.length]
        g.face(
          [
            at(canopy.point(-0.22, -0.22), h + 2.19),
            at(canopy.point(limit + 0.22, -0.22), h + 2.19),
            at(canopy.point(limit + 0.22, 2.87), h + 2.388),
            at(canopy.point(-0.22, 2.87), h + 2.388),
          ],
          tone,
          4,
        )
      }
      const back = 0.25 + depth * 0.1315 + 0.061
      g.wall(
        pointAt(mid + half * 0.617, back),
        pointAt(mid + half * 0.123, back),
        h + 0.82,
        h + ch - 0.47,
        0x475454,
        1,
      )
      g.wall(
        pointAt(mid - half * 0.214, back),
        pointAt(mid - half * 0.712, back),
        h + 0.053,
        h + ch - 0.318,
        0x675d51,
        5,
      )
      // Closed terraces have a short side window and a drip course.
      if (detail() < 0.722) {
        const x = mid + (detail() < 0.5 ? -1 : 1) * (half + 0.051)
        g.wall(
          pointAt(x, lip * 0.562),
          pointAt(x, lip * 0.562 + 1.275),
          h + 0.839,
          h + ch - 0.579,
          0x394647,
          1,
        )
      }
      g.fine = true
      if (ornament() < 0.71 && cw > 3.6 && depth > 12) {
        const base = pointAt(mid - 0.91, 1.26)
        g.prism(rect(...base, 0.182, 0.182), h + ch + 0.12, 3.92, iron, stone, 2)
        for (const dy of [3.109, 3.753]) {
          const top = h + ch + dy
          g.wall([base[0] - 0.881, base[1]], [base[0] + 0.881, base[1]], top, top + 0.104, iron, 2)
          g.wall([base[0], base[1] - 0.636], [base[0], base[1] + 0.636], top + 0.087, top + 0.189, iron, 2)
        }
      }
      g.fine = false
    }
    if (!mansard) {
      if (corner && profile < (style === 1 ? 0.063 : 0.195) && w > 12) {
        // Glazed belvedere over one corner, with a faceted ceramic cap.
        const x = mix(mix(a, b, 0.5), mix(c, d, 0.5), 0.205)
        const r = Math.min(3.09, w * 0.16)
        const base = octagon(...x, r, r * 0.57)
        const start = h + (style === 1 ? 2.84 : 0)
        g.prism(base, start, 2.871, 0xd0ba99, trim, code, 1)
        const cap = octagon(...x, r + 0.352, r * 0.611)
        const top = at(x, start + 5.21)
        for (let k = 0; k < 8; k++) {
          g.face(
            [at(cap[k], start + 2.87), at(cap[(k + 1) % 8], start + 2.87), top],
            [0x815044, 0x6a6758, 0x657772, 0x934f3e, 0x615448][i % 5],
            3,
          )
        }
      } else if (profile < 0.419) {
        const side = ornament() > 0.5 ? 0.16 : 0.68
        for (let k = 0; k < 3; k++) {
          const u = w * side + k * 1.27
          const depth = style === 1 ? 8.18 : 2.47
          g.face(
            [
              at(point(u, depth), h + 0.263),
              at(point(u + 1.18, depth), h + 0.263),
              at(point(u + 1.18, depth + 1.73), h + 1.341),
              at(point(u, depth + 1.73), h + 1.341),
            ],
            0x314555,
            1,
          )
        }
      }
      if (ornament() < 0.626) {
        const x = point(w * 0.24, 1.226)
        g.prism(rect(...x, 1.23, 0.819), h, 1.737, stone, shadow)
        if (profile > 0.67) g.prism(rect(...x, 0.454, 0.423), h + 1.737, 0.997, 0xa16c4e, iron)
      }
    } else {
      const vent = point(w * 0.26, depth * 0.39)
      g.prism(rect(...vent, 0.826, 0.818), h + 1.77, 3.14, stone, shadow)
    }
    if (style === 1 && w > 12) {
      // Set-back attic with an exposed roof terrace and longitudinal glazing.
      const top = box(0.5 * w, 4.19, w * 0.732, 4.51)
      g.prism(top, h, 2.807, stone, trim)
      g.wall(point(w * 0.163, 1.885), point(w * 0.837, 1.885), h + 0.729, h + 2.411, 0x52656b, 1)
    }
    // Low roof dividers separate shared terraces. Planters, textile shades
    // and screened stair rails should remain readable against taller roofs.
    if (!mansard && w > 11 && depth > 12) {
      const u = detail() > 0.5 ? 0.231 : 0.784
      const l = mix(a, c, u),
        r = mix(b, d, u)
      const wall = parcelFrame(l, r)
      const span = wall.len
      if (u > 0.5 || (style !== 1 && profile > 0.475 && profile < 0.818)) {
        const x0 = span * 0.126,
          x1 = span * (0.468 + 0.343 * detail())
        const y = h + 0.539 + 0.755 * detail()
        g.wall(wall.point(x0, 0), wall.point(x1, 0), h, y, stone, 0, 0, 0.877, 0.421)
        g.slab(wall.box((x0 + x1) * 0.5, 0, x1 - x0, 0.32), y, trim)
        if (detail() < 0.483) {
          const terrace = wall.box((x0 + x1) * 0.5, 0.439, (x1 - x0) * 0.87, 0.631)
          const shrub = shades[Math.floor(detail() * shades.length)]
          const bush = y + 0.216 + detail() * 0.637
          for (let j = 0; j < 4; j++) {
            const p = terrace[j],
              q = terrace[(j + 1) % 4]
            g.wall(p, q, h + 0.211, bush, shrub, 6, 0, 0.831, 0.283)
          }
          g.slab(terrace, bush, shrub, 6)
        }
      }
    }
    // Keep the inner and party-wall parapets in the skyline mesh. The
    // latter starts at the taller roof, so there is only one shared wall.
    g.wall(c, d, h, h + 0.751, trim)
    const edge = Math.max(h, prior.height)
    g.wall(a, c, edge, edge + 0.772, stone)
    g.fine = true
    g.wall(point(0, -0.218), point(w, -0.218), 3.64, 3.926, stone)
    const turn = style === 1 ? 0 : Math.floor(rng() * 3)
    for (let j = 1; j < n; j++) {
      const y = 3.821 + ((j - 1) * (h - 3.821)) / (n - 1)
      if (style === 2 && j % 2 === 0) continue
      const reach = style === 1 ? 1.14 : 0.713
      const l = turn === 1 ? w * 0.22 : 0.389,
        r = turn === 2 ? w * 0.78 : w - 0.409
      const A = point(l, -reach),
        B = point(r, -reach)
      g.slab([A, B, point(r, 0.022), point(l, 0.022)], y, style === 1 ? trim : stone, 0, 0.826)
      g.wall(A, B, y - 0.157, y, trim)
      if (style === 1 || j === 1) {
        g.wall(A, B, y, y + 0.566, style === 1 ? 0x748588 : iron, 2)
        g.wall(A, B, y + 0.566, y + 0.677, trim)
      }
      if (rng() > 0.69) {
        const x = (r - l) * 0.356 + l
        const awning = [
          at(point(x - 1.75, -1.436), y + 1.759),
          at(point(x + 1.75, -1.436), y + 1.759),
          at(point(x + 1.75, -0.031), y + 2.61),
          at(point(x - 1.75, -0.031), y + 2.61),
        ]
        g.face(awning, [0x9b6553, 0x6a8166, 0xc39c61, 0xbeaf89][i % 4], 4)
      }
    }
    // Roof lights on flat terraces.
    if (!mansard) {
      const light = penthouse(rearWidth * 0.795, depth * 0.255, Math.min(2.81, rearWidth * 0.264), 2.218)
      g.prism(light, h, 0.594, stone, 0x7e9397)
    }
    g.fine = false
  }
  // avenue() owns the distant curb. The street layer fits the near paving
  // to these same footprints, including the chamfers.
}

const shades = [0x626534, 0x59603c, 0x505d35, 0x757a3a, 0x87874c, 0x4f5734, 0x516341]
function treetop(g: Block, x: number, z: number, r: number, root: number, rng: () => number) {
  const start = g.uv.length
  const colour = shades[Math.floor(rng() * shades.length)]
  const h = root + r * (1.42 + 0.56 * rng()),
    fall = r * (0.708 + 0.25 * rng())
  const points: Plan[] = []
  const offset = circle * rng()
  const variety = seed(Math.floor(27293 * x + 12748 * z + 572 * offset))
  const shape = variety()
  const scale = shape < 0.23 ? 0.611 : shape > 0.72 ? 1.16 : 0.963
  const lift = shape < 0.23 ? 1.628 : shape > 0.72 ? 0.847 : 1.131
  r *= scale
  for (let j = 0; j < 7; j++) {
    const a = offset + (circle * j) / 7
    points.push([x + cos(a) * r * (0.752 + 0.401 * rng()), z - sin(a) * r * (0.75 + 0.357 * rng())])
  }
  const top: XYZ = [x + r * (rng() - 0.5), h + fall * lift, z + r * (rng() - 0.5)]
  const first = g.xyz.length
  for (let j = 0; j < 7; j++) {
    const a = points[j],
      b = points[(j + 1) % points.length]
    const y = h + 0.15 * fall * sin(j * 2.8),
      y2 = h + 0.15 * fall * sin(((j + 1) % 7) * 2.8)
    const ca = at(mix([x, z], a, 0.713), h + 0.648 * fall * lift + 0.117 * fall * sin(j * 3))
    const cb = at(mix([x, z], b, 0.713), h + 0.648 * fall * lift + 0.117 * fall * sin(((j + 1) % 7) * 3))
    const brightness = 0.867 + 0.145 * rng()
    g.face([at(a, y), at(b, y2), cb, ca], colour, 6, 0, 0, brightness, 0.615)
    g.face([ca, cb, top], colour, 6, 0, 0, brightness, 0.96)
    g.face([at(b, y2), at(a, y), [x, h - fall, z]], colour, 6, 0, 0, 0.276, 1.914)
  }
  // Secondary lobes make the tree line porous at medium distances.
  for (let j = 0; j < 7; j += 2) {
    g.fine = j !== 0
    const p = mix([x, z], points[j], 0.731 + 0.254 * variety())
    const ring = rect(...p, r * (0.57 + 0.24 * rng()), r * (0.59 + 0.17 * rng()))
    const v = h + fall * rng() * 0.716 * lift
    for (let i = 0; i < 4; i++) {
      const a = ring[i],
        b = ring[(i + 1) % 4]
      g.face(
        [at(a, v), at(b, v), at(p, v + fall * (0.32 + (0.12 * j) / 7))],
        colour,
        6,
        0,
        0,
        0.89 + 0.251 * rng(),
        0.841,
      )
      g.face([at(b, v), at(a, v), at(p, v - 0.577 * fall)], colour, 6, 0, 0, 0.44, 1.378)
    }
  }
  g.fine = false
  // Keep the broad, rounded distribution of light as the secondary
  // leaves drop away. All vertices on the same lobe use radial normals.
  for (let i = first; i < g.xyz.length; i += 3) {
    const dx = g.xyz[i] - x,
      dy = (g.xyz[i + 1] - h) * 1.39,
      dz = g.xyz[i + 2] - z
    const inv = 1 / Math.hypot(dx, dy, dz)
    g.normals[i] = dx * inv
    g.normals[i + 1] = dy * inv
    g.normals[i + 2] = dz * inv
  }
  g.wall([x - 0.211, z], [x + 0.211, z], root, h, 0x574538)
  g.wall([x, z - 0.211], [x, z + 0.211], root, h, 0x645342)
  if (root < 0.5) {
    g.ground.tree(rect(x, z, 0.42, 0.42), h, r)
    for (let i = start + 1; i < g.uv.length; i += 2) g.uv[i] = -768
  }
}

function gardenCourt(g: Block, rng: () => number) {
  const enclosure = octagon(0, 0, 31.9, 7.1)
  g.slab(enclosure, 0.155, 0x867d66)
  const planted = rng()
  if (planted < 0.296) {
    g.slab(rect(0, 0, 41, 44), 0.217, 0x657344)
    g.slab(rect(0, 0, 39.6, 3.92), 0.277, 0xc1b18f)
    if (planted < 0.119) {
      g.slab(rect(0, 1, 13.1, 26.8), 0.328, 0xe0d3c0)
      g.slab(rect(0, 1, 10.9, 24.3), 0.397, 0x519a98, 1)
    }
  }
  for (let side = 0; side < 4; side++) {
    const a = enclosure[side * 2],
      b = enclosure[side * 2 + 1]
    const { box, point, len } = parcelFrame(a, b)
    const n = 2 + Math.floor(rng() * 2)
    for (let k = 0; k < n; k++) {
      const w = (len - 14) / n,
        u = 7 + w * (k + 0.5)
      if (rng() < 0.217 + planted * 0.1) {
        const tree = point(u, 6.38)
        treetop(g, ...tree, 3 + rng() * 3.5, 0.166, rng)
        continue
      }
      const h = 3.822 + Math.floor(rng() * 2.57) * 3.28
      const wall = tones[Math.floor(rng() * tones.length)]
      const roof = tile[Math.floor(rng() * tile.length)]
      const d = rng() * 4.36 + 6.544
      const hut = box(u, d / 2 + 0.22, w * 0.977, d)
      g.prism(hut, 0.145, h, wall, roof, 16 * (4 + Math.floor(rng() * 64) * 4), Math.round(h / 3.35))
      g.fine = true
      g.prism(box(u, d * 0.482, 3.235, 2.137), h + 0.145, 0.722, stone, 0x92a4a8)
      g.fine = false
    }
  }
  if (planted > 0.67) {
    // Saw-tooth workshop roofs inside former industrial plots.
    const wallH = 4.51 + rng() * 4.67
    const count = 3 + Math.floor(rng() * 3)
    g.prism(rect(0, 0, count * 5.3, 29), 0.14, wallH, 0xb7a688, 0x927b6f, 64, 2)
    for (let k = 0; k < count; k++) {
      const x = (k - (count - 1) / 2) * 5.3,
        h = wallH + 0.244
      g.face(
        [
          [x - 2.65, h, 14.59],
          [x + 1.66, h + 2.91, 14.59],
          [x + 1.66, h + 2.91, -14.59],
          [x - 2.65, h, -14.59],
        ],
        0x9d8476,
        3,
      )
      g.face(
        [
          [x + 1.66, h + 2.91, 14.59],
          [x + 2.65, h, 14.59],
          [x + 2.65, h, -14.59],
          [x + 1.66, h + 2.91, -14.59],
        ],
        0x71949e,
        1,
      )
      for (const z of [-14.5, 14.5])
        g.face(
          [
            [x - 2.65, h - 0.16, z],
            [x + 2.65, h - 0.16, z],
            [x + 1.66, h + 2.91, z],
          ],
          0x9a8c7f,
        )
    }
  } else {
    for (let k = 0; k < 12; k++) {
      const a = (PI * k) / 6
      const r = 13.45 + rng() * 5.814
      const x = cos(a) * r,
        z = sin(a) * r
      if (planted < 0.119 && Math.abs(x) < 7.2) continue
      treetop(g, x, z, 2.79 + rng() * 3.562, 0.221, rng)
    }
  }
}

export const carPaint = [0x74302c, 0xdee1da, 0x395064, 0xbbc1bc, 0x515355, 0x232c36, 0x29282d]

function avenue(g: Block, outline: Plan[], rng: () => number) {
  // A continuous curb follows the cut corners and the diagonal boulevard.
  const cx = outline.reduce((sum, p) => sum + p[0], 0) / outline.length
  const cz = outline.reduce((sum, p) => sum + p[1], 0) / outline.length
  const curb = outline.map((p) => mix([cx, cz], p, outline.length === 4 ? 1.104 : 1.079))
  g.prism(curb, -0.2, 0.215, 0x928474, 0xb4a898)
  for (let k = 0; k < outline.length; k++) {
    const a = outline[k],
      b = outline[(k + 1) % outline.length]
    const { point, len, box } = parcelFrame(a, b)
    if (len < 40) continue
    const interval = 8.69 + 3.94 * rng()
    for (let x = 3.49; x < len - 3; x += interval) {
      if (rng() > 0.089) {
        const p = point(x, -2.87)
        treetop(g, ...p, 2.311 + rng() * 2.14, 0.06, rng)
      }
      if (rng() > 0.29) {
        // Keep a sloping windscreen in the skyline index too. This hull is
        // inset so the incoming detailed vehicle can envelop it at 105 m.
        g.fine = false
        const model = Math.floor(rng() * carPaint.length)
        const size = model % 2 ? 4.276 : 4.596
        const col = carPaint[model]
        const s = x + 0.87
        const start = g.uv.length
        g.ground.vehicle(box(s, -5.802, size, 1.876), model)
        const body = box(s, -5.802, size - 0.18, 1.515)
        const glass = box(s - 0.082, -5.802, 2.55, 1.489)
        const roof = box(s - 0.241, -5.802, 1.464, 1.347)
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4
          g.wall(body[i], body[j], -0.079, 0.644, col, 7, 0, 1, 0.214)
          g.face(
            [at(glass[i], 0.644), at(glass[j], 0.644), at(roof[j], 1.25), at(roof[i], 1.25)],
            0x46515d,
            1,
          )
        }
        g.slab(body, 0.644, col, 7)
        g.slab(roof, 1.25, col, 7)
        for (let i = start + 1; i < g.uv.length; i += 2) g.uv[i] = -770
      }
      g.fine = false
    }
  }
}

function residential(id: number) {
  const g = new Block(),
    rng = seed(62428 + id * 4531)
  const outline = octagon(0, 0, 52, 10.741 + rng() * 4.286)
  const n = 5 + Math.floor(rng() * 3.4)
  ring(g, outline, [0, 0], 0.634 + rng() * 0.036, rng, n)
  gardenCourt(g, rng)
  avenue(g, outline, rng)
  return g.mesh('Mansana ' + id)
}

function diagonal(id: number) {
  const g = new Block(),
    rng = seed(73995 + id * 753)
  // A pair of triangular building fronts leaves an uninterrupted diagonal
  // boulevard between the two intersections, independent of lot widths.
  for (const s of [1, -1]) {
    const tri: Plan[] = [
      [-32 * s, 52 * s],
      [39 * s, 52 * s],
      [52 * s, 39 * s],
      [52 * s, -32 * s],
    ]
    ring(g, tri, [24 * s, 24 * s], 0.475, rng, 5 + Math.floor(rng() * 3))
    avenue(g, tri, rng)
    for (let j = 0; j < 5; j++) {
      treetop(g, (22 + rng() * 11) * s, (21 + rng() * 11) * s, 3.546 + rng() * 2.22, 0.16, rng)
    }
  }
  return g.mesh('Passeig ' + id)
}

function lantern(g: Block, x: number, z: number, base: number, r: number, scale: number, colour: number) {
  // Stepped stone drum, cornices and a faceted ceramic dome.
  const courses = [
    [0, 1.11, stone],
    [0.23, 1.11, trim],
    [0.34, 0.963, trim],
    [0.68, 0.963, colour],
    [0.704, 1.043, stone],
    [0.787, 1.043, trim],
    [0.87, 0.98, colour],
    [1.139, 0.862, colour],
    [1.382, 0.64, colour],
    [1.494, 0.41, colour],
    [1.522, 0.213, colour],
    [1.62, 0.238, stone],
    [1.687, 0.231, trim],
    [1.92, 0.181, stone],
    [2.13, 0.047, colour],
  ]
  const point = (k: number, v: number): XYZ => {
    const [h, d] = courses[v]
    const a = (k * circle) / 12
    return [x + r * d * cos(a), base + scale * h, z + r * d * sin(a)]
  }
  for (let i = 1; i < courses.length; i++) {
    for (let k = 0; k < 12; k++) {
      const tone = i === 3 ? 0x534d42 : courses[i][2]
      g.face([point(k, i - 1), point(k, i), point(k + 1, i), point(k + 1, i - 1)], tone, i === 3 ? 1 : 0)
      if (i === 3) {
        const a = (k * circle) / 12
        const xx = x + r * 0.955 * cos(a),
          zz = z + r * 0.955 * sin(a)
        g.prism(rect(xx, zz, r * 0.12, r * 0.12), base + scale * 0.333, scale * 0.39, stone, trim)
      }
    }
  }
  g.prism(rect(x, z, 0.181, 0.181), base + scale * 2.11, 1.92, 0xa58042, trim)
  g.prism(rect(x, z, 1.32, 0.184), base + scale * 2.11 + 1.24, 0.174, 0xb78e47, trim)
}

function publicSpace(id: number) {
  const rng = seed(77221 + id * 927),
    g = new Block()
  const park = octagon(0, 0, 54.6, 12)
  g.slab(park, 0.076, 0xa6967d)
  g.slab(octagon(0, 0, 50.94, 11), 0.162, 0x767747)
  g.slab(rect(0, 0, 101.67, 6.277), 0.268, 0xbca882)
  g.slab(rect(0, 0, 6.287, 101.77), 0.292, 0xbda67f)
  if (id === 1) {
    // Three vaulted market aisles with clerestories.
    for (let i = -1; i <= 1; i++) {
      const w = i === 0 ? 21.82 : 12.4
      const x = i * 17.18
      const h = i === 0 ? 14.875 : 9.163
      g.prism(rect(x, 0, w, 69.772), 0, h, 0xb08c72, stone, 64 + (i + 1) * 64, Math.round(h / 4))
      for (let j = 0; j < 10; j++) {
        function p(k: number, s: number): XYZ {
          const a = k * PI * 0.1
          return [x - w * 0.512 * cos(a), h + 0.261 + sin(a) * w * 0.299, 35.436 * s]
        }
        g.face(
          [p(j, 1), p(j + 1, 1), p(j + 1, -1), p(j, -1)],
          j === 5 || j === 4 ? 0x86aba9 : 0x70827a,
          j === 5 || j === 4 ? 1 : 3,
        )
        for (const s of [1, -1]) g.face([p(j, s), p(j + 1, s), [x, h - 0.164, 35.436 * s]], 0xb29176)
      }
    }
  }
  if (id === 2 || id >= 4) {
    g.prism(rect(0, 0, 28.917, 69.472), 0.083, 18.5, 0xc6b199, stone, 48, 4)
    for (const s of [-1, 1]) {
      g.face(
        [
          [s * 14.91, 18.42, 35.1],
          [0, 25.617, 35.1],
          [0, 25.617, -35.1],
          [s * 14.91, 18.42, -35.1],
        ],
        0xa76144,
        3,
      )
      g.face(
        [
          [-14.677, 18.414, 34.87 * s],
          [14.677, 18.414, 34.87 * s],
          [0, 25.696, 34.87 * s],
        ],
        0xc8ab87,
      )
    }
    const bell = octagon(-18.7, 27.8, 5.24, 2.82)
    g.prism(bell, 0.146, 38.29, 0xc2a07f, stone)
    g.prism(octagon(-18.7, 27.8, 5.54, 3.122), 38.436, 0.822, trim, trim)
    g.prism(bell, 39.258, 8.667, 0xd5b693, trim, 48, 1)
    const paint = id === 4 ? 0x895548 : id === 5 ? 0x879482 : 0x55756f
    const crown = octagon(-18.7, 27.8, 5.53, 2.874)
    g.prism(crown, 47.925, 0.592, trim, stone)
    if (id === 2 || id === 5) {
      lantern(g, -18.7, 27.8, 48.517, 4.26, 5.78, paint)
    } else {
      for (let i = 0; i < 8; i++) {
        const p = at(crown[i], 48.517)
        g.face([p, at(crown[(i + 1) % 8], 48.517), [-18.7, 62.998, 27.8]], paint)
        g.prism(rect(p[0], p[2], 0.57, 0.57), 48.45, 1.966, stone, trim)
      }
    }
    const cut = id === 2 ? -7 : -14
    if (id === 2 || id === 4) {
      g.prism(rect(0, cut, 48.7, 17.18), 0.32, 17.83, 0xb9aa8c, 0xad6243, 48, 3)
      const r = id === 2 ? 12.7 : 8.71
      g.prism(octagon(0, cut, r, r * 0.53), 18.15, 7.96, 0xa28e72, stone, 16, 2)
      lantern(g, 0, cut, 26.11, r * 0.885, id === 2 ? 12.1 : 8.12, paint)
    }
    for (const s of [-1, 1]) {
      const q = s * 14.67
      for (let j = -4; j <= 4; j++) {
        const z = j * 7.39
        if (j < 4 || s === 1) g.prism(rect(q, z, 1.841, 1.043), 0.16, 17.9, 0xc6b597, trim)
        if (j < 4) g.prism(rect(s * 12.524, z, 4.17, 0.314), 18.48, 1.47, 0xbd7753, 0xb67a55)
      }
      g.prism(rect(s * 14.35, 0, 0.972, 70.31), 18.19, 0.664, trim, stone)
      g.prism(rect(0, s * 34.84, 29.733, 0.53), 18.26, 0.834, trim, stone)
    }
    if (id === 5) {
      g.prism(octagon(17, 26, 4.76, 2.958), 0.14, 33, 0xc6b497, trim, 48, 6)
      lantern(g, 17, 26, 33.14, 4.05, 4.58, paint)
    }
  }
  if (id === 3) {
    g.prism(rect(0, 0, 73.6, 47.6), 0.16, 3.15, stone, 0xc2b19d)
    g.slab(rect(0, 0, 69.85, 43.8), 3.483, 0x627c46)
    for (const side of [-1, 1]) g.slab(rect(0, side * 19.71, 69.85, 3.37), 3.582, 0xb36a4e)
  }
  for (let i = 0; i < 122; i++) {
    const x = (rng() - 0.5) * 96.8,
      z = (rng() - 0.5) * 96.8
    if (Math.abs(x) < 4.5 || Math.abs(z) < 4.5) continue
    if (id === 3 && Math.abs(z) < 27 && Math.abs(x) < 39) continue
    if ((id === 1 || id === 2 || id >= 4) && Math.abs(x) < 26 && Math.abs(z) < 38) continue
    treetop(g, x, z, 3.1 + rng() * 4.92, 0.23, rng)
  }
  return g.mesh('Equipament ' + id)
}

function offices(id: number) {
  const g = new Block(),
    rng = seed(722 + 19 * id)
  const base = octagon(0, 0, 52.4, 13)
  g.prism(base, 0.041, 7.854, 0xa3a198, stone, 16 * (2 + 4 * id), 2)
  const core = octagon(0, 0, 19.555, id === 2 ? 10.556 : 2.884)
  const height = [71.87, 55.371, 64.455][id]
  const glass = [0x627984, 0x597677, 0x455260][id]
  g.prism(core, 7.895, height - 7.895, glass, stone, 1)
  for (let i = 0; i < 8; i++) {
    const { point, len } = parcelFrame(core[i], core[(i + 1) % 8])
    for (let j = 0; j < Math.round(len / 3.3); j++) {
      const v = (j * len) / Math.round(len / 3.3)
      g.wall(point(v, -0.183), point(v + 0.272, -0.183), 7.9, height, id === 1 ? stone : 0x989696, 2)
    }
    for (let y = 8.18; y < height; y += 3.325) {
      const l = point(0, -0.328),
        r = point(len, -0.328)
      g.wall(l, r, y, y + (id === 0 ? 0.868 : 0.613), id === 2 ? iron : 0x9fa2a1)
      g.fine = true
      g.slab([l, r, point(len, 0.03), point(0, 0.03)], y + 0.113, stone)
      g.fine = false
    }
  }
  g.prism(octagon(0, 0, 19.91, id === 2 ? 10.681 : 3.119), height, 0.828, 0xa9a39b, 0x7c7a75)
  g.prism(rect(2.493, -2.39, 18.6, 15.2), height + 0.828, 4.327, 0xa9a497, stone, 5)
  g.prism(rect(-4.151, 3.276, 0.479, 0.479), height + 5.155, 7.309, stone, stone)
  for (let k = 0; k < 4; k++) {
    const { box } = parcelFrame(base[2 * k], base[2 * k + 1])
    const side = box(39.51, 14.875, 57.722, 18.15)
    const n = 3 + Math.floor(rng() * 4)
    g.prism(side, 7.895, n * 3.12, tones[k + 2], stone, 16 * (2 + 4 * k), n)
    for (const v of [21, 32, 51]) g.prism(box(v, 14.829, 6.97, 4.18), 7.895 + n * 3.12, 1.486, iron, trim, 5)
  }
  avenue(g, base, rng)
  return g.mesh('Oficines ' + id)
}

// A block is independent, so the loader can let the browser handle input
// between blocks without changing the order of the seeded layout.
function* series(count: number, build: (id: number) => T.BufferGeometry) {
  const shapes: T.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    shapes.push(build(i))
    yield
  }
  return shapes
}

export function* city(f: Fabric, material: T.Material) {
  const rng = seed(711858)
  const blocks = yield* series(18, residential)
  const crossings = yield* series(3, diagonal)
  const parks = yield* series(7, publicSpace)
  const tall = yield* series(3, offices)
  const landmarks = new Map([
    ['-2/2', parks[1]],
    ['1/3', parks[0]],
    ['-3/-2', parks[2]],
    ['3/1', parks[3]],
    ['2/-3', parks[4]],
    ['-5/-1', tall[1]],
    ['6/-2', tall[0]],
    ['5/-2', tall[2]],
    ['-6/3', tall[2]],
    ['-3/6', tall[0]],
    ['0/-6', parks[0]],
    ['-6/-4', parks[1]],
    ['-5/1', parks[0]],
    ['1/6', parks[3]],
    ['3/5', parks[1]],
    ['-2/-5', parks[5]],
    ['-7/0', parks[6]],
    ['-5/5', parks[3]],
    ['-5/6', parks[0]],
    ['5/3', parks[0]],
  ])
  const seen = new Map<string, T.BufferGeometry>()
  // Duplicate only the light index for the outer band. Reusing the high
  // mesh there would let the nearest copy keep all distant blocks detailed.
  for (let i = -9; i <= 9; i++)
    for (let j = -9; j <= 9; j++) {
      if (Math.abs(i) <= 1 && Math.abs(j) <= 1) continue
      const x = i * 123 + Math.sign(i) * (j === 0 ? Math.max(0, 49 - 6 * (Math.abs(i) - 1)) : 0)
      const z = j * 134 - 45
      const distance = Math.hypot(x, z + 45)
      if (distance > 1175) continue
      const key = i + '/' + j
      const diag = i + j === -6 || (i + j === 3 && i <= 2)
      let mesh: T.BufferGeometry
      if (diag) mesh = crossings[Math.floor(rng() * crossings.length)]
      else if (landmarks.has(key)) mesh = landmarks.get(key)!
      else {
        do mesh = blocks[Math.floor(rng() * blocks.length)]
        while (mesh === seen.get(i - 1 + '/' + j) || mesh === seen.get(i + '/' + (j - 1)))
      }
      seen.set(key, mesh)
      const turn = Math.floor(rng() * (diag ? 2 : 4)) * (diag ? PI : PI / 2)
      const narrow = j === 0 ? 0.989 : 1.005 + rng() * 0.025
      const scale: XYZ = [narrow, 0.898 + rng() * 0.157, 1.013 + rng() * 0.054]
      if ((turn / PI) % 1 !== 0) [scale[0], scale[2]] = [scale[2], scale[0]]
      const far = distantGeometry.get(mesh)
      const transform = f.add(material, distance > 470 && far ? far : mesh, [x, 0, z], scale, turn)
      footprints.get(mesh)!.place(f.bounds, transform)
    }
}
