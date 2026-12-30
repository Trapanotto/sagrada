import { buildNow } from './build'
import * as T from 'three'
import type { Palette } from './atelier'
import type { Ground, Point } from './ground'
import { elevation, onQuay, quay } from './land'
import { carPaint } from './city'
import { seed } from './fabric'

const { abs, hypot, max, min } = Math
const plus = ([x, z]: Point, [u, v]: Point, t = 1): Point => [x + u * t, z + v * t]
const diff = ([x, z]: Point, [u, v]: Point): Point => [x - u, z - v]
const dot = ([x, z]: Point, [u, v]: Point) => x * u + z * v
const mix = (a: Point, b: Point, t: number) => plus(a, diff(b, a), t)
const centre = (a: Point, b: Point) => mix(a, b, 0.5)
const axis = ([x, z]: Point): Point => {
  const len = hypot(x, z)
  return [x / len, z / len]
}
const left = ([x, z]: Point): Point => [-z, x]

interface Edge {
  a: Point
  b: Point
  u: Point
  n: Point
  len: number
  width: number
  style: number
}

// Parking and street furniture need only long fronts. Leave the offset
// corners for the much smaller set of sidewalks visible to the walker.
export function fronts(poly: Point[], style: number, minimum = 0) {
  const centre: Point = [0, 0]
  for (const [x, z] of poly) {
    centre[0] += x / poly.length
    centre[1] += z / poly.length
  }
  const width = [4.5, 4.31, 3.94, 2.78][style] ?? 3.5
  const result: Edge[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length]
    const dx = b[0] - a[0], dz = b[1] - a[1]
    const len = hypot(dx, dz)
    if (len < minimum) continue
    const u: Point = [dx / len, dz / len]
    const v = left(u)
    const n: Point = dot(v, diff(a, centre)) > 0 ? v : [-v[0], -v[1]]
    result.push({ a, b, u, n, len, width, style })
  }
  return result
}

// Intersect offset lines to keep the sidewalk width constant on oblique lots.
export function edges(poly: Point[], style: number) {
  const sides = fronts(poly, style)
  const corners = sides.map(({ a, n, width }, i) => {
    const prev = sides[(i + sides.length - 1) % sides.length].n
    return plus(a, plus(prev, n), width / max(0.27, 1 + dot(prev, n)))
  })
  return sides.map(({ a, b, u, n, len, width }, i) => ({
    a, b, u, n, len, width, style,
    start: corners[i],
    end: corners[(i + 1) % sides.length],
  }))
}

// A single flexible strip spans an entire curb including its rounded lip,
// vertical face, dark gutter joint and storm channel. Horizontal units
// run from zero to one along the road, depth is in metres outwards.
function kerbProfile() {
  const profile = [
    [-0.255, 0.028],
    [-0.238, 0.046],
    [-0.032, 0.046],
    [-0.008, 0.037],
    [0, 0.016],
    [0.009, -0.115],
    [0.062, -0.121],
    [0.292, -0.118],
    [0.338, -0.132],
  ]
  const coords: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  for (let i = 1; i < profile.length; i++) {
    const [a, h] = profile[i - 1],
      [b, k] = profile[i],
      index = coords.length / 3
    coords.push(0, h, a, 0, k, b, 1, k, b, 1, h, a)
    uv.push(0, a, 0, b, 1, b, 1, a)
    indices.push(index, index + 1, index + 2, index, index + 2, index + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function pavingTriangle(reverse: boolean) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 0, 1, 1, 0, 0], 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(reverse ? [1, 0, 1, 1, 0, 0] : [0, 0, 0, 1, 1, 0], 2))
  g.computeVertexNormals()
  return g
}

export function streetDetail(ground: Ground, palette: Palette) {
  return buildNow(buildStreetDetail(ground, palette))
}

export function* buildStreetDetail(ground: Ground, palette: Palette) {
  const material = new T.MeshStandardMaterial({
    name: 'streetdetail',
    vertexColors: true,
    roughness: 0.84,
  })
  // Reuse the grain and normal maps from the city's asphalt. The fragment
  // finish separates the panots, granite, cast iron and paint by UV band.
  material.normalMap = palette.street.normalMap ?? null
  material.normalScale.setScalar(0.23)
  material.userData.scale = 1.67
  const meshes: T.InstancedMesh[] = []
  const matrix = new T.Matrix4()
  function batch(
    name: string,
    kind: number,
    capacity: number,
    shape: T.BufferGeometry = new T.PlaneGeometry().rotateX(-Math.PI / 2),
  ) {
    shape.name = 'Carrers / ' + name
    const uv = shape.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + kind * 2)
    const mesh = new T.InstancedMesh(shape, material, capacity)
    mesh.count = 0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    meshes.push(mesh)
    return (p: Point, y: number, u: Point, v: Point, rise = 0, tilt = 0) => {
      if (mesh.count === capacity) return
      matrix.set(u[0], 0, v[0], p[0], rise, 1, tilt, y, u[1], 0, v[1], p[1], 0, 0, 0, 1)
      mesh.setMatrixAt(mesh.count++, matrix)
    }
  }
  const paving = batch('Panot de flor', 0, 544, pavingTriangle(false))
  const outer = batch('Panot de flor · vora', 0, 544, pavingTriangle(true))
  const kerb = batch('Vorada de granit', 1, 544, kerbProfile())
  const white = batch('Pintura blanca', 2, 2900)
  const gold = batch('Pintura groga', 3, 1150)
  const blue = batch('Àrea blava', 4, 880)
  const drain = batch('Embornals', 5, 440)
  const cover = batch('Tapes de registre', 6, 320, new T.CircleGeometry(0.5, 40).rotateX(-Math.PI / 2))
  const arrow = batch('Fletxes', 7, 145)
  const tactile = batch('Paviment tàctil', 8, 320)
  const plaza = batch('Plaça de les Glòries', 9, 1, new T.CircleGeometry(0.5, 144).rotateX(-Math.PI / 2))
  const boardwalk = batch('Passeig del port', 10, 3)
  const scale = ([x, z]: Point, t: number): Point => [x * t, z * t]
  function panel(emit: typeof white, at: Point, u: Point, len: number, width: number, y: number) {
    emit(at, y, scale(u, len), scale(left(u), width))
  }
  function landmarkGround(x: number, z: number) {
    const tower: Point = [1221, 1082]
    if (hypot(x - tower[0], z - tower[1]) < 258) {
      panel(plaza, tower, [1, 0], 121, 121, -0.068)
      for (let i = 0; i < 44; i++) {
        const a = ((i + 0.5) * Math.PI) / 22
        const radial: Point = [Math.cos(a), Math.sin(a)]
        panel(drain, plus(tower, radial, 57.62), left(radial), 1.38, 0.22, -0.055)
        if (i % 4 === 0) panel(cover, plus(tower, radial, 51.85), radial, 0.62, 0.62, -0.057)
      }
    }
    if (hypot(x - quay.x, z - quay.z) > quay.d + 240) return
    const across: Point = [Math.cos(quay.yaw), Math.sin(quay.yaw)],
      along = left(across)
    const at = (u: number, v: number) => plus(plus([quay.x, quay.z], across, u), along, v)
    const start = -312,
      end = quay.d - 20
    for (const side of [-1, 1]) {
      const edge = (quay.w - 10) * side
      panel(boardwalk, at(edge, (start + end) * 0.5), along, end - start, 18, 0.034)
      for (let i = start + 9; i < end; i += 12) {
        panel(drain, at(edge - 8.1 * side, i), along, 0.96, 0.22, 0.044)
        panel(white, at(edge - 5.68 * side, i + 2), along, 3.16, 0.112, 0.043)
        panel(white, at(edge - 5.68 * side, i - 4), along, 3.16, 0.112, 0.043)
        panel(cover, at(edge + 3.28 * side, i), along, 0.46, 0.46, 0.047)
      }
    }
    panel(boardwalk, at(0, quay.d - 10), across, 2 * quay.w - 2, 18, 0.034)
  }
  function sidewalk(e: Edge & { start: Point; end: Point }) {
    const { a, b, start, end, u, n, len } = e
    const h = elevation(...a),
      k = elevation(...b)
    if (onQuay(...a) || onQuay(...b) || h < -0.01 || k < -0.01 || abs(h - k) > 0.13 * len) return
    const at = (s: number, t: number) => plus(plus(a, u, s), n, t)
    const triangle = (emit: typeof paving, p: Point, q: Point, r: Point) => {
      const base = elevation(...p)
      emit(p, base + 0.036, diff(q, p), diff(r, p), elevation(...q) - base, elevation(...r) - base)
    }
    const flat = max(abs(h), abs(k), abs(elevation(...start)), abs(elevation(...end))) < 0.001
    const pieces = flat ? 1 : Math.ceil(len / 7)
    for (let j = 0; j < pieces; j++) {
      const p = mix(a, b, j / pieces),
        q = mix(a, b, (j + 1) / pieces)
      const r = mix(start, end, j / pieces),
        s = mix(start, end, (j + 1) / pieces)
      triangle(paving, p, q, r)
      triangle(outer, s, r, q)
      const base = elevation(...r)
      kerb(r, base, diff(s, r), n, elevation(...s) - base)
    }
    if (!flat || len < 21) return
    // Short runoff slots at the downstream end of each stone channel.
    for (let s = 5.49; s < len - 2; s += 24.3) {
      panel(drain, at(s, e.width + 0.175), u, 0.746, 0.275, -0.104)
    }
    for (let s = 8.17; s < len - 4; s += 29.5) {
      const p = at(s, 1.51)
      if (ground.clear(...p, 0.33)) panel(cover, p, u, 0.55, 0.55, 0.046)
    }
  }
  // Two opposing fronts jointly own the markings. The actual clear width
  // determines whether a street has space for parallel parking on each side.
  function boulevard(e: Edge, other: Edge, start: number, end: number, reserve: boolean) {
    const { u, n, a } = e
    const offset = dot(diff(other.a, a), other.n)
    const far = (s: number) => (offset - s * dot(u, other.n)) / dot(n, other.n) - other.width
    const near = e.width
    const at = (s: number, t: number) => plus(plus(a, u, s), n, t)
    const middle = (s: number) => (near + far(s)) / 2
    const center = at((start + end) / 2, middle((start + end) / 2))
    if ((abs(center[0]) < 332 && abs(center[1] + 45) < 210) || onQuay(...center)) return
    // Some freestanding blocks share the same orientation as the street
    // in front. Never paint through an intervening building or courtyard.
    for (const k of [0.22, 0.5, 0.78]) {
      const s = start + (end - start) * k
      if ([0.21, 0.5, 0.79].some((t) => !ground.clear(...at(s, near + t * (far(s) - near)), 0, true))) return
    }
    if (
      abs(elevation(...center)) > 0.01 ||
      [start, end].some(
        (s) => abs(elevation(...at(s, near))) > 0.01 || abs(elevation(...at(s, far(s)))) > 0.01,
      )
    )
      return
    const span = end - start,
      space = min(far(start), far(end)) - near
    if (space < 7) return
    const flow = axis(diff(at(end, middle(end)), at(start, middle(start))))
    const parking = space > 11
    if (reserve && !parking) return
    const lines = space > 31 ? 5 : space > 19 ? 3 : 1
    const play = parking ? 2.55 : 0
    const inner = space / 2 - play
    const paint = Math.abs(Math.round(center[0] * 0.42 + center[1] * 0.218)) % 3 === 0 ? blue : gold
    for (const sign of [-1, 1]) {
      const d = sign > 0 ? axis(diff(at(end, far(end)), at(start, far(start)))) : u
      const border = (s: number) => (sign > 0 ? far(s) : near)
      const dir = dot(n, left(u)) * sign
      if (reserve && (sign > 0 ? other : e).style < 2) continue
      if (parking) {
        const stalls = max(2, Math.round((span - 9) / 5.85))
        const stride = (span - 9) / stalls
        for (let j = 0; j < stalls; j++) {
          const s = start + 4.5 + (j + 0.5) * stride
          if (reserve) {
            const p = at(s, border(s) - sign * 1.31)
            const random = seed(Math.round(p[0] * 6193 + p[1] * 421))
            if (random() > 0.36 || !ground.clear(...p, 1.08)) continue
            const model = Math.floor(random() * carPaint.length)
            const half = model % 2 ? 2.138 : 2.298
            const along = scale(d, dir * half)
            const a = plus(p, along, -1),
              b = plus(p, along)
            if (!ground.clear(...a, 0.99) || !ground.clear(...b, 0.99)) continue
            const normal = scale(left(d), dir * 0.938)
            ground.polygon(
              [plus(a, normal), plus(b, normal), diff(b, normal), diff(a, normal)],
              undefined,
              undefined,
              { model, proxy: false },
            )
            continue
          }
          const t = border(s) - sign * 2.41
          panel(paint, at(s, t), d, stride - 0.037, 0.093, -0.112)
          const x = s - stride / 2
          panel(paint, at(x, border(x) - sign * 1.92), d, 0.107, 0.94, -0.112)
        }
      }
      if (reserve) continue
      const x = sign > 0 ? start + 10.8 : end - 10.8
      panel(arrow, at(x, middle(x) + (sign * inner) / (lines + 1)), scale(flow, dir), 4.26, 1.12, -0.108)
    }
    if (reserve) return
    for (let row = 0; row < lines; row++) {
      const offset = ((row - (lines - 1) / 2) * inner * 2) / (lines + 1)
      for (let s = start + 6.35; s < end - 5; s += 5.673) {
        const p = at(s, middle(s) + offset)
        if (ground.clear(...p, 0.4)) panel(white, p, flow, 2.63, 0.132, -0.114)
      }
    }
    for (const [s, sign] of [
      [start - 1.94, 1],
      [end + 1.94, -1],
    ]) {
      const width = far(s) - near - 0.88
      const count = Math.floor(width / 0.89)
      const spacing = width / count
      for (let j = 0; j < count; j++) {
        const p = at(s, near + 0.44 + (j + 0.5) * spacing)
        if (
          ground.clear(...p, 0.36) &&
          ground.clear(...plus(p, u, 1.19)) &&
          ground.clear(...plus(p, u, -1.19))
        )
          panel(white, p, u, 2.88, 0.467, -0.109)
      }
      for (const v of [near + 0.87, far(s) - 0.87]) {
        const p = at(s + sign * 3.72, v)
        if (ground.clear(...p, 0.35)) panel(white, p, u, 3.07, 0.118, -0.114)
      }
      const h = s + sign * 3.31
      panel(white, at(h, middle(h) - (sign * dot(n, left(u)) * inner) / 2), flow, 0.394, inner - 0.24, -0.113)
      for (const v of [near - 1.1, far(s) + 1.1]) {
        const p = at(s + sign * 2.5, v)
        if (ground.clear(...p, 0.34)) panel(tactile, p, u, 1.46, 0.648, 0.043)
      }
    }
    const lid = at(start + span * 0.57, middle(start + span * 0.57) + 1.53)
    if (ground.clear(...lid, 0.37)) panel(cover, lid, u, 0.819, 0.819, -0.097)
  }

  function pair(e: Edge, b: Edge, reserve: boolean) {
    if (dot(e.n, b.n) > -0.993) return
    // Canonical direction makes the bay centres independent of camera
    // position and of the order in which spatial cells were traversed.
    if (e.a[0] > b.a[0] || (e.a[0] === b.a[0] && e.a[1] > b.a[1])) [e, b] = [b, e]
    const da = diff(b.a, e.a),
      db = diff(b.b, e.a)
    const span = dot(da, e.n)
    if (span < 13 || span > 55) return
    const p = dot(da, e.u),
      q = dot(db, e.u)
    const start = max(0, min(p, q)),
      end = min(e.len, max(p, q))
    if (end - start > 39) boulevard(e, b, start, end, reserve)
  }

  // Resolve parking before navigation or a map click can place the visitor.
  // No render-frame work changes collisions. Each pair is considered once.
  const cells = new Map<number, Edge[]>()
  let scanned = 0
  for (const { outline, facade } of ground.buildings) {
    if (++scanned % 256 === 0) yield
    if (!outline || !facade || facade.style < 2) continue
    for (const e of fronts(outline, facade.style, 43)) {
      if (e.len <= 43) continue
      const [cx, cz] = centre(e.a, e.b)
      if (e.style === 3 && !ground.clear(...plus([cx, cz], e.n, 1.1))) continue
      const key = Math.floor(cx / 150) * 1024 + Math.floor(cz / 150)
      for (const i of [-1024, 0, 1024])
        for (const j of [-1, 0, 1]) {
          const prior = cells.get(key + i + j)
          if (prior) for (const other of prior) pair(other, e, true)
        }
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push(e)
    }
  }
  cells.clear()

  let lastX = Infinity,
    lastZ = Infinity
  function update(x: number, z: number) {
    if (hypot(x - lastX, z - lastZ) < 12) return
    lastX = x
    lastZ = z
    for (const mesh of meshes) mesh.count = 0
    const streets: Edge[] = []
    for (const { outline, facade } of ground.nearby(x, z, 247)) {
      if (!outline || !facade) continue
      for (const e of edges(outline, facade.style)) {
        const [cx, cz] = centre(e.a, e.b)
        if (e.style === 3 && !ground.clear(...plus([cx, cz], e.n, 1.1))) continue
        const d = hypot(x - cx, z - cz)
        if (d < 166 + e.len * 0.5) sidewalk(e)
        if (e.len > 43 && d < 204 + e.len * 0.5) streets.push(e)
      }
    }
    // Restrict pairings to overlapping, nearly parallel street walls.
    for (let i = 0; i < streets.length; i++)
      for (let j = i + 1; j < streets.length; j++) pair(streets[i], streets[j], false)
    landmarkGround(x, z)
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  return { meshes, update }
}
